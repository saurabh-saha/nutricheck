import { describe, it, expect } from 'vitest'
import { presignUrl } from '../netlify/lib/r2.mjs'

// AWS's published Signature V4 example for a presigned GET ("Authenticating Requests: Using Query Parameters").
describe('R2 / S3 request signing', () => {
  it('matches the AWS SigV4 presigned URL example', () => {
    const url = presignUrl({
      method: 'GET', host: 'examplebucket.s3.amazonaws.com', path: '/test.txt', region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expires: 86400, now: new Date('2013-05-24T00:00:00Z'),
    })
    expect(url).toContain('X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404')
  })
})
