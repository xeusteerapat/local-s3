export interface Bucket {
  Name: string;
  CreationDate: Date;
}

export interface S3Object {
  Key: string;
  LastModified: Date;
  ETag: string;
  Size: number;
  StorageClass: string;
}

export interface ListObjectsResponse {
  IsTruncated: boolean;
  Contents: S3Object[];
  Name: string;
  Prefix?: string;
  MaxKeys: number;
  KeyCount: number;
}

export interface CreateBucketRequest {
  bucket: string;
}

export interface PutObjectRequest {
  bucket: string;
  key: string;
  body: Buffer;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface GetObjectRequest {
  bucket: string;
  key: string;
}

export interface DeleteObjectRequest {
  bucket: string;
  key: string;
}

export interface ObjectMetadata {
  contentType?: string;
  lastModified: string;
}
