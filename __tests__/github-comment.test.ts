import * as github from '@actions/github';
import GithubComment from '../src/github/github-comment';
import { CalculatedMsgram } from '../src/service/service';

jest.mock('@actions/github', () => ({
    getOctokit: jest.fn(),
    context: {
        repo: {
            owner: 'owner',
            repo: 'repo',
        },
    },
}));

describe('Create message Tests', () => {

    // create a before each to reset the mocks after each test and set the mock data
    beforeEach(() => {

        jest.resetAllMocks();
    });

    test('should create a message correctly', () => {
        const mockData: CalculatedMsgram = {
            repository: [{ key: 'mockRepo', value: 'mockValue' }],
            version: [{ key: 'mockVersion', value: '1.0.0' }],
            measures: [{ key: 'mockMeasure', value: 100 }],
            subcharacteristics: [{ key: 'mockSubCharacteristic', value: 10 }],
            characteristics: [{ key: 'mockCharacteristic', value: 20 }],
            tsqmi: [{ key: 'mockTsqmi', value: 30 }],
        };
        
        const githubComment = new GithubComment();
        const result = githubComment.createMessage([mockData]);
    
        expect(result).toContain('## MeasureSoftGram Analysis Results');
        expect(result).toContain('### TSQMI Values');
        expect(result).toContain('30.00');
        expect(result).toContain('### Characteristics Values');
        expect(result).toContain(`* **${mockData.characteristics[0].key}**: ${mockData.characteristics[0].value.toFixed(2)}`);
    });

    test('should create a message from the Service object response format', () => {
        const serviceResponse: CalculatedMsgram = {
            analysis: 42043,
            release: 16,
            is_partial: false,
            missing_inputs: [],
            characteristics: [
                { id: 1, characteristic_id: 2, key: 'reliability', value: 0.938, created_at: '2026-11-28T20:00:00Z' },
                { id: 2, characteristic_id: 3, key: 'maintainability', value: 0.865, created_at: '2026-11-28T20:00:00Z' },
            ],
            tsqmi: { id: 24261, value: 0.741, created_at: '2026-11-28T20:00:00Z' },
        };

        const githubComment = new GithubComment();
        const result = githubComment.createMessage(serviceResponse);

        expect(result).toContain('## MeasureSoftGram Analysis Results');
        expect(result).toContain('0.74');
        expect(result).toContain('* **reliability**: 0.94');
        expect(result).toContain('* **maintainability**: 0.86');
    });

    test('should fall back to characteristic_id when key is missing and N/A when tsqmi is missing', () => {
        const serviceResponse = {
            characteristics: [
                { id: 10, characteristic_id: 2, value: 0.5 },
                { id: 11, value: 0.75 },
            ],
            tsqmi: [],
        } as CalculatedMsgram;

        const githubComment = new GithubComment();
        const result = githubComment.createMessage(serviceResponse);

        expect(result).toContain('N/A');
        expect(result).toContain('* **characteristic_2**: 0.50');
        expect(result).toContain('* **characteristic_11**: 0.75');
    });

    test('should throw an error when calculation result is empty', () => {
        const githubComment = new GithubComment();
        expect(() => githubComment.createMessage([])).toThrow('Invalid MeasureSoftGram calculation result.');
    });

});

describe('createOrUpdateComment function', () => {
    afterEach(() => {
        jest.resetAllMocks();
    });

    test('should update the existing comment', async () => {
        const mockOctokit = {
            rest: {
                issues: {
                    listComments: jest.fn().mockResolvedValue({
                        data: [
                            {
                                user: {
                                    login: 'github-actions[bot]',
                                },
                                body: '## MeasureSoftGram Analysis Results',
                                id: '123',
                            },
                        ],
                    }),
                    updateComment: jest.fn(),
                    createComment: jest.fn(),
                },
            },
        };

        const githubComment = new GithubComment();
        await githubComment.createOrUpdateComment(1, 'Test message', mockOctokit);

        expect(mockOctokit.rest.issues.updateComment).toHaveBeenCalledWith({
            ...github.context.repo,
            comment_id: '123',
            body: 'Test message',
        });
        expect(mockOctokit.rest.issues.createComment).not.toHaveBeenCalled();
    });

    test('should create a new comment if no existing comment is found', async () => {
        const mockOctokit = {
            rest: {
                issues: {
                    listComments: jest.fn().mockResolvedValue({ data: [] }),
                    updateComment: jest.fn(),
                    createComment: jest.fn(),
                },
            },
        };

        const githubComment = new GithubComment();
        await githubComment.createOrUpdateComment(1, 'Test message', mockOctokit);

        expect(mockOctokit.rest.issues.createComment).toHaveBeenCalledWith({
            ...github.context.repo,
            issue_number: 1,
            body: 'Test message',
        });
        expect(mockOctokit.rest.issues.updateComment).not.toHaveBeenCalled();
    });
});