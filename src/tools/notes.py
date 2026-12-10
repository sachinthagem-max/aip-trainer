# Verified notes for skills the practice files test only lightly. Every fact below was checked
# against the linked AWS page on 2026-12-10. Lines marked (pattern) are design patterns, not product facts.
EXAM_URL = 'https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html'
D = 'https://docs.aws.amazon.com/'
NOTES = {
'1.6.2': dict(know=[
  'Intent routing with Amazon Comprehend: train a custom classifier, create a real-time endpoint (CreateEndpoint, sized in inference units), then call ClassifyDocument. It returns classes with confidence scores.',
  '(pattern) When the top intent score is low, or two intents are close, ask a clarifying question before calling the FM or a tool.',
  'Conversation history in DynamoDB: key items by session, and set a TTL attribute (a Number, in Unix epoch seconds) so old turns expire.',
  'TTL deletes happen within a few days of expiry and use no write capacity. Expired items can still be read until then, so filter them out in queries.',
 ], src=[('Comprehend real-time custom classification', D + 'comprehend/latest/dg/class-sync-api.html'),
         ('DynamoDB time to live', D + 'amazondynamodb/latest/developerguide/TTL.html')]),
'2.5.2': dict(know=[
  'Amplify AI kit: a conversation route plus the AIConversation React component give a chat UI. Under the hood it uses AppSync and Lambda to call Bedrock\'s Converse API, and stores history in DynamoDB.',
  'OpenAPI-first: API Gateway REST APIs import OpenAPI 2.0 and 3.0 definitions, so the contract can come first and be shared with front-end teams.',
  'No-code: Bedrock Prompt Management and Bedrock Flows let non-developers version prompts and chain steps without writing code.',
 ], src=[('Amplify AI kit: conversation', 'https://docs.amplify.aws/react/ai/conversation/'),
         ('API Gateway: import a REST API', D + 'apigateway/latest/developerguide/api-gateway-import-api.html')]),
'2.5.3': dict(know=[
  'Bedrock Data Automation (BDA) turns documents, images, audio and video into structured output. Standard output works with no setup.',
  'Custom output uses blueprints, which are instructions for what to extract and how to shape it. You attach blueprints to a BDA project and pass the project with each file.',
  'One project can hold up to 40 document blueprints, plus one image, one audio and one video blueprint. BDA sends each document to the blueprint that best matches its layout.',
  '(pattern) CRM or ERP enhancement: a Lambda function calls the FM or BDA, then writes the result back to the business system through its API, often fired by an event.',
 ], src=[('BDA custom output and blueprints', D + 'bedrock/latest/userguide/bda-custom-output-idp.html'),
         ('BDA standard output', D + 'bedrock/latest/userguide/bda-standard-output.html')]),
'4.2.3': dict(know=[
  'Batch inference suits large jobs that do not need an answer right away. AWS prices it 50% below on-demand for select models.',
  'A batch job (CreateModelInvocationJob) reads JSONL files from S3 and writes responses to S3. It needs a service role, and its timeout is 24 to 168 hours (default 24).',
  'modelInvocationType can be Converse or InvokeModel (the default). A job that runs in a VPC, or uses buckets in another account, must be created through the API.',
  'For interactive traffic, watch TimeToFirstToken. It is emitted only for streaming calls (ConverseStream, InvokeModelWithResponseStream).',
 ], src=[('Create a batch inference job', D + 'bedrock/latest/userguide/batch-inference-create.html'),
         ('Amazon Bedrock pricing', 'https://aws.amazon.com/bedrock/pricing/'),
         ('Bedrock runtime metrics', D + 'bedrock/latest/userguide/monitoring-runtime-metrics.html')]),
'4.3.5': dict(know=[
  'OpenSearch Serverless sends CloudWatch metrics such as SearchRequestLatency, SearchRequestErrors, IngestionRequestLatency, IngestionDocumentErrors, and SearchOCU / IndexingOCU for capacity.',
  'HNSW tuning: a higher m or ef_construction improves recall but costs memory or build time. A higher ef_search improves recall but adds query latency.',
  'Titan Text Embeddings V2 offers 1,024 (default), 512 or 256 dimensions. Fewer dimensions mean a smaller index and faster search, with some accuracy loss.',
  '(pattern) Data quality: re-embed after changing the embedding model, since vectors from two models cannot be mixed. Watch ingestion errors to catch documents that failed.',
 ], src=[('OpenSearch Serverless CloudWatch metrics', D + 'opensearch-service/latest/developerguide/monitoring-cloudwatch.html'),
         ('Selecting HNSW hyperparameters', 'https://opensearch.org/blog/a-practical-guide-to-selecting-hnsw-hyperparameters/'),
         ('Titan Text Embeddings', D + 'bedrock/latest/userguide/titan-embedding-models.html')]),
'5.1.7': dict(know=[
  'AgentCore Evaluations scores agent sessions with evaluators. Built-in evaluators are named Builtin.<Name>, for example Builtin.Helpfulness.',
  'Batch evaluation covers up to 500 sessions (adjustable) with up to 10 evaluators. An on-demand evaluation uses 1 evaluator. An online evaluation config can hold up to 25.',
  '(pattern) Judge three things separately: did the task finish, did the agent pick and call the right tools with valid inputs, and did its reasoning steps follow from the evidence.',
 ], src=[('AgentCore Evaluations', D + 'bedrock-agentcore/latest/devguide/evaluations.html'),
         ('Built-in evaluators', D + 'bedrock-agentcore/latest/devguide/built-in-evaluators-overview.html')]),
'5.1.9': dict(know=[
  'SageMaker deployment guardrails shift traffic with blue/green (all at once, canary or linear) or rolling updates. A baking period watches CloudWatch alarms and rolls back on its own.',
  'Deployment guardrails apply to real-time and asynchronous endpoints.',
  'Bedrock automatic model evaluation jobs take up to 1,000 prompts per job. Run the same prompt set before and after a change to catch regressions.',
  '(pattern) Synthetic checks: replay fixed user journeys on a schedule, and compare answers with a grounding or LLM-judge score to spot hallucination and drift.',
 ], src=[('SageMaker deployment guardrails', D + 'sagemaker/latest/dg/deployment-guardrails.html')]),
}
