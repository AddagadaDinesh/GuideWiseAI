# WinterWise AI architecture

## Request flow
1. React website is hosted on AWS Amplify.
2. Amazon Cognito authenticates users and issues tokens.
3. Website calls API Gateway with the Cognito JWT.
4. API Gateway routes requests to Python Lambda functions.
5. Lambda reads/writes DynamoDB and optionally invokes Amazon Bedrock.
6. S3 can store private user uploads using short-lived presigned URLs.

## Important production changes
- Configure a Cognito User Pool authorizer on API Gateway routes.
- The included SAM template is a backend starter and does not yet wire Cognito authorizers.
- Replace wildcard CORS with the exact deployed Amplify origin.
- Use a custom Cognito attribute or trusted group for admin role; do not trust a client-provided role.
- Ensure each conversation query is scoped to the authenticated `sub`.
- Add validation, rate limiting, audit logging and monitoring.
- Implement retrieval of verified official source material before using Bedrock for factual answers.
