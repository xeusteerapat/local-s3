import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import type {
  Bucket,
  S3Object,
  ListObjectsResponse,
  PutObjectRequest,
  GetObjectRequest,
  DeleteObjectRequest,
  ObjectMetadata,
} from '../types/s3';

export class S3Service {
  private dataDir: string;

  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.initializeStorage();
  }

  private async initializeStorage(): Promise<void> {
    try {
      await fs.access(this.dataDir);
    } catch {
      await fs.mkdir(this.dataDir, { recursive: true });
    }
  }

  private getBucketPath(bucketName: string): string {
    return path.join(this.dataDir, bucketName);
  }

  private getObjectPath(bucketName: string, objectKey: string): string {
    return path.join(this.dataDir, bucketName, objectKey);
  }

  async createBucket(bucketName: string): Promise<void> {
    const bucketPath = this.getBucketPath(bucketName);

    try {
      await fs.access(bucketPath);
      throw new Error('BucketAlreadyExists');
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }

    await fs.mkdir(bucketPath, { recursive: true });
  }

  async listBuckets(): Promise<Bucket[]> {
    try {
      const entries = await fs.readdir(this.dataDir, { withFileTypes: true });
      const buckets: Bucket[] = [];

      for (const entry of entries) {
        if (entry.isDirectory()) {
          const bucketPath = path.join(this.dataDir, entry.name);
          const stats = await fs.stat(bucketPath);

          buckets.push({
            Name: entry.name,
            CreationDate: stats.birthtime,
          });
        }
      }

      return buckets;
    } catch {
      return [];
    }
  }

  async deleteBucket(bucketName: string): Promise<void> {
    const bucketPath = this.getBucketPath(bucketName);

    try {
      const objects = await fs.readdir(bucketPath);
      if (objects.length > 0) {
        throw new Error('BucketNotEmpty');
      }

      await fs.rmdir(bucketPath);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error('NoSuchBucket');
      }
      throw error;
    }
  }

  async putObject(request: PutObjectRequest): Promise<{ ETag: string }> {
    const { bucket, key, body, contentType } = request;
    const objectPath = this.getObjectPath(bucket, key);

    const objectDir = path.dirname(objectPath);
    await fs.mkdir(objectDir, { recursive: true });

    await fs.writeFile(objectPath, body);

    // Store metadata if provided
    if (contentType) {
      const metadataPath = `${objectPath}.metadata`;
      const metadata = {
        contentType,
        lastModified: new Date().toISOString(),
      };
      await fs.writeFile(metadataPath, JSON.stringify(metadata));
    }

    const etag = crypto.createHash('md5').update(body).digest('hex');

    return { ETag: `"${etag}"` };
  }

  async getObject(request: GetObjectRequest): Promise<Buffer> {
    const { bucket, key } = request;
    const objectPath = this.getObjectPath(bucket, key);

    try {
      return await fs.readFile(objectPath);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error('NoSuchKey');
      }
      throw error;
    }
  }

  async getObjectMetadata(bucket: string, key: string): Promise<ObjectMetadata | null> {
    const objectPath = this.getObjectPath(bucket, key);
    const metadataPath = `${objectPath}.metadata`;

    try {
      const metadataContent = await fs.readFile(metadataPath, 'utf-8');
      return JSON.parse(metadataContent) as ObjectMetadata;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  async deleteObject(request: DeleteObjectRequest): Promise<void> {
    const { bucket, key } = request;
    const objectPath = this.getObjectPath(bucket, key);

    try {
      await fs.unlink(objectPath);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error('NoSuchKey');
      }
      throw error;
    }
  }

  async listObjects(
    bucketName: string,
    prefix?: string,
    maxKeys = 1000,
  ): Promise<ListObjectsResponse> {
    const bucketPath = this.getBucketPath(bucketName);

    try {
      const objects: S3Object[] = [];
      await this.walkDirectory(bucketPath, bucketPath, objects, prefix);

      const filteredObjects = prefix
        ? objects.filter((obj) => obj.Key.startsWith(prefix))
        : objects;

      const limitedObjects = filteredObjects.slice(0, maxKeys);

      return {
        IsTruncated: filteredObjects.length > maxKeys,
        Contents: limitedObjects,
        Name: bucketName,
        Prefix: prefix,
        MaxKeys: maxKeys,
        KeyCount: limitedObjects.length,
      };
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error('NoSuchBucket');
      }
      throw error;
    }
  }

  private async walkDirectory(
    dirPath: string,
    basePath: string,
    objects: S3Object[],
    prefix?: string,
  ): Promise<void> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      const relativePath = path.relative(basePath, fullPath);

      if (entry.isDirectory()) {
        await this.walkDirectory(fullPath, basePath, objects, prefix);
      } else {
        if (prefix && !relativePath.startsWith(prefix)) {
          continue;
        }

        const stats = await fs.stat(fullPath);
        const etag = crypto
          .createHash('md5')
          .update(relativePath)
          .digest('hex');

        objects.push({
          Key: relativePath.replace(/\\/g, '/'),
          LastModified: stats.mtime,
          ETag: `"${etag}"`,
          Size: stats.size,
          StorageClass: 'STANDARD',
        });
      }
    }
  }
}
