import * as github from '@actions/github';

import { CalculatedMsgramResult } from '../service/service';

interface Comment {
    user: {
        login: string;
    };
    body: string;
}

export default class GithubComment {
    public createMessage(result: CalculatedMsgramResult): string {
        const entry = Array.isArray(result) ? result[0] : result;
        if (!entry) {
            throw new Error('Invalid MeasureSoftGram calculation result.');
        }

        const tsqmiItem = Array.isArray(entry.tsqmi) ? entry.tsqmi[0] : entry.tsqmi;
        const tsqmiValue = typeof tsqmiItem?.value === 'number' ? tsqmiItem.value.toFixed(2) : 'N/A';

        const characteristicsLines = (entry.characteristics ?? [])
            .map((characteristic) => {
                const label = characteristic.key ?? `characteristic_${characteristic.characteristic_id ?? characteristic.id ?? 'unknown'}`;
                return `* **${label}**: ${characteristic.value.toFixed(2)}`;
            })
            .join('\n');

        const message = `
      ## MeasureSoftGram Analysis Results
  
      ### TSQMI Values
  
      ${tsqmiValue}
  
      ### Characteristics Values
  
      ${characteristicsLines}
  
      ###`.trim().replace(/^\s+/gm, '');

        return message;
    }
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public async createOrUpdateComment(pullRequestNumber: number, message: string, octokit: any) {
        // Check if a comment already exists on the pull request
        const { data: comments } = await octokit.rest.issues.listComments({
            ...github.context.repo,
            issue_number: pullRequestNumber
        });
        const actionUser = "github-actions[bot]"
        
        const existingComment = comments.find(
            (comment: Comment) => {
                return comment.user.login === actionUser && comment.body.includes('## MeasureSoftGram Analysis Results');
            }
        );

        if (existingComment) {
            // Comment already exists, update it
            await octokit.rest.issues.updateComment({
                ...github.context.repo,
                comment_id: existingComment.id,
                body: message
            });
        } else {
            // Comment doesn't exist, create a new comment
            await octokit.rest.issues.createComment({
                ...github.context.repo,
                issue_number: pullRequestNumber,
                body: message
            });
        }
    }
}