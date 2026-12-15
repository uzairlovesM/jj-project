const required = [
  'APPWRITE_ENDPOINT',
  'APPWRITE_PROJECT_ID',
  'APPWRITE_MEDIA_BUCKET_ID',
  'APPWRITE_API_KEY',
];

const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  console.error('Copy .env.example to .env.local and add the server-only Appwrite key secret.');
  process.exit(1);
}

const endpoint = process.env.APPWRITE_ENDPOINT.replace(/\/$/, '');
const projectId = process.env.APPWRITE_PROJECT_ID;
const bucketId = process.env.APPWRITE_MEDIA_BUCKET_ID;
const key = process.env.APPWRITE_API_KEY;

try {
  const response = await fetch(`${endpoint}/storage/buckets/${encodeURIComponent(bucketId)}`, {
    method: 'GET',
    headers: {
      'X-Appwrite-Project': projectId,
      'X-Appwrite-Key': key,
    },
    cache: 'no-store',
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof payload.message === 'string' ? payload.message : `HTTP ${response.status}`;
    throw new Error(`Appwrite bucket check failed: ${message}`);
  }

  const failures = [];
  if (payload.$id !== bucketId) failures.push('bucket ID does not match APPWRITE_MEDIA_BUCKET_ID');
  if (payload.enabled !== true) failures.push('bucket is disabled');
  if (payload.fileSecurity !== true) failures.push('file-level security is not enabled');
  if (Array.isArray(payload.$permissions) && payload.$permissions.length !== 0) failures.push('bucket-level permissions are not empty');
  if (Number(payload.maximumFileSize) !== 20 * 1024 * 1024) failures.push('maximum file size is not 20 MiB');
  if (payload.encryption !== true) failures.push('encryption is not enabled');
  if (payload.antivirus !== true) failures.push('antivirus scanning is not enabled');
  if (payload.stripMetadata !== true) failures.push('metadata stripping is not enabled');

  if (failures.length) {
    console.error('Appwrite bucket is reachable, but its security settings need attention:');
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }

  console.log('Appwrite connection verified.');
  console.log(`Project: ${projectId}`);
  console.log(`Bucket: ${payload.name} (${bucketId})`);
  console.log('Private file security, encryption, antivirus, 20 MiB limit and metadata stripping: OK');
  console.log('The API key value was not printed.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Appwrite verification failed.');
  process.exitCode = 1;
}
