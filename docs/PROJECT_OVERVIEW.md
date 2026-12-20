# GuideWise AI — Project Overview

## Project Identity
- **Project Title**: GuideWise AI
- **Tagline**: *Your AI Guide to Travel, Safety & Consumer Rights.*
- **Repository**: https://github.com/AddagadaDinesh/GuideWiseAI (`main`)
- **Project Type**: Responsive Web Application (React + Vite + Python AWS Serverless Backend)

## Problem Statement
During travel disruptions, adverse seasonal weather, online-shopping disputes, and everyday consumer issues, people often lack quick, clear, verifiable guidance. Official procedures are spread across multiple portals and written in dense legal/administrative language, making it hard to identify immediate next steps.

## Proposed Solution
GuideWise AI combines **16 curated, plain-language awareness guides** (linked directly to official government `https://` portals) with a **conversational AI assistant powered by Amazon Bedrock** and **secure per-user account features** powered by Amazon Cognito and DynamoDB. Visitors can explore public guides and ask questions immediately in **Guest Mode**, while registered users unlock private saved favourites, chat history, and profile management.

## Main Features
1. **Guest Mode (Zero Friction)**: Full access to homepage, all 16 guides, search/filtering, and public AI assistant without registering. Restricted actions display a friendly **Sign In to Save** prompt.
2. **Registered User Mode**: Secure Cognito registration, email verification, sign-in, password reset/change, profile management (`name`, `homeRegion`, `travelNotes`), saved favourite guides, saved/resumable/deletable chat history, and secure logout.
3. **16 Verified-Source Guides**:
   - *Winter Travel (6)*: clothing preparation, packing checklist, road travel precautions, travel planning, train delays/cancellations, lost belongings.
   - *Seasonal Safety (4)*: cold-weather health & safety, snow & icy-road precautions, emergency preparation, fog & low-visibility safety.
   - *Consumer Protection (6)*: core consumer rights, online shopping disputes, refunds & cancellations, damaged/defective products, complaint filing process, official grievance resources.
4. **AI Assistant with Grounding & Safety Guardrails**: Calls Amazon Bedrock exclusively on the backend, grounds responses with matching DynamoDB guides, rejects empty/oversized inputs, maps throttling/access errors clearly, avoids fabricating laws or emergency certainty, and directs urgent situations to `112`.
5. **RBAC-Protected Admin Dashboard**: Aggregate non-PII usage statistics and guide CRUD management with HTTPS source URL enforcement.

## Known Limitations
- Live AWS deployment is pending AWS CLI/SAM installation, AWS account authentication, Bedrock model selection, and explicit billing approval.
- Static awareness guides are general educational information, not legal or medical advice.
- Local development mode does not authenticate passwords against a real identity server.

## Future Scope
- Multilingual support for major Indian languages.
- Vector-search RAG pipeline over verified government PDFs/circulars.
- Official live weather/transport advisory feeds (IMD, Indian Railways).
- Optional private evidence/document uploads in S3 with short-lived presigned URLs.
- Automated GitHub Actions CI/CD for tests and SAM deployments.
