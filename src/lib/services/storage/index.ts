import { createClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * Storage Service for Competitor Snapshots, Screenshots, and PDF Reports
 * Primary: Supabase Storage / UploadThing
 * Fallback: In-memory store for local testing
 */

export interface StorageUploadResult {
  url: string;
  key: string;
  size: number;
  contentType: string;
}

export interface StorageService {
  uploadHtmlSnapshot(
    competitorId: string,
    pageId: string,
    htmlContent: string,
  ): Promise<StorageUploadResult>;
  uploadScreenshot(
    competitorId: string,
    pageId: string,
    imageBuffer: Buffer,
  ): Promise<StorageUploadResult>;
  uploadPdfReport(
    reportId: string,
    pdfBuffer: Buffer,
  ): Promise<StorageUploadResult>;
  getSnapshotContent(key: string): Promise<string | null>;
  deleteFiles(keys: string[]): Promise<void>;
}

const globalForStorage = globalThis as unknown as {
  _storageMemoryStore?: Map<
    string,
    { content: string | Buffer; contentType: string }
  >;
};

class StorageServiceImpl implements StorageService {
  private supabase: SupabaseClient | null = null;
  private bucketName: string;
  private memoryStore =
    globalForStorage._storageMemoryStore ||
    (globalForStorage._storageMemoryStore = new Map());

  private bucketChecked = false;

  constructor() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    this.bucketName =
      process.env.SUPABASE_STORAGE_BUCKET || "competitor-snapshots";

    try {
      if (
        supabaseUrl &&
        supabaseKey &&
        !supabaseUrl.includes("your-project.supabase.co") &&
        !supabaseKey.includes("your-supabase") &&
        supabaseKey.length > 20
      ) {
        this.supabase = createClient(supabaseUrl, supabaseKey);
      }
    } catch (err) {
      console.warn(
        "Could not initialize Supabase storage client, using fallback:",
        err,
      );
      this.supabase = null;
    }
  }

  private async ensureBucket() {
    if (!this.supabase || this.bucketChecked) return;
    try {
      const { data: buckets } = await this.supabase.storage.listBuckets();
      if (buckets && !buckets.some((b) => b.name === this.bucketName)) {
        await this.supabase.storage.createBucket(this.bucketName, {
          public: true,
        });
      }
      this.bucketChecked = true;
    } catch (err) {
      console.warn("Could not create/check Supabase bucket:", err);
    }
  }

  async uploadHtmlSnapshot(
    competitorId: string,
    pageId: string,
    htmlContent: string,
  ): Promise<StorageUploadResult> {
    const timestamp = Date.now();
    const key = `snapshots/${competitorId}/${pageId}/${timestamp}.html`;
    const buffer = Buffer.from(htmlContent, "utf8");

    if (this.supabase) {
      try {
        await this.ensureBucket();
        const { data, error } = await this.supabase.storage
          .from(this.bucketName)
          .upload(key, buffer, {
            contentType: "text/html",
            upsert: true,
          });

        if (!error && data) {
          const { data: publicUrlData } = this.supabase.storage
            .from(this.bucketName)
            .getPublicUrl(key);

          return {
            key,
            url: publicUrlData.publicUrl,
            size: buffer.length,
            contentType: "text/html",
          };
        }
      } catch (err) {
        console.warn(
          "Supabase upload failed, falling back to memory store:",
          err,
        );
      }
    }

    this.memoryStore.set(key, {
      content: htmlContent,
      contentType: "text/html",
    });
    return {
      key,
      url: `/api/storage?key=${encodeURIComponent(key)}`,
      size: buffer.length,
      contentType: "text/html",
    };
  }

  async uploadScreenshot(
    competitorId: string,
    pageId: string,
    imageBuffer: Buffer,
  ): Promise<StorageUploadResult> {
    const timestamp = Date.now();
    const key = `screenshots/${competitorId}/${pageId}/${timestamp}.webp`;

    if (this.supabase) {
      try {
        await this.ensureBucket();
        const { data, error } = await this.supabase.storage
          .from(this.bucketName)
          .upload(key, imageBuffer, {
            contentType: "image/webp",
            upsert: true,
          });

        if (!error && data) {
          const { data: publicUrlData } = this.supabase.storage
            .from(this.bucketName)
            .getPublicUrl(key);

          return {
            key,
            url: publicUrlData.publicUrl,
            size: imageBuffer.length,
            contentType: "image/webp",
          };
        }
      } catch (err) {
        console.warn(
          "Supabase screenshot upload failed, using memory store:",
          err,
        );
      }
    }

    this.memoryStore.set(key, {
      content: imageBuffer,
      contentType: "image/webp",
    });
    return {
      key,
      url: `/api/storage?key=${encodeURIComponent(key)}`,
      size: imageBuffer.length,
      contentType: "image/webp",
    };
  }

  async uploadPdfReport(
    reportId: string,
    pdfBuffer: Buffer,
  ): Promise<StorageUploadResult> {
    const key = `reports/${reportId}.pdf`;

    if (this.supabase) {
      try {
        const { data, error } = await this.supabase.storage
          .from(this.bucketName)
          .upload(key, pdfBuffer, {
            contentType: "application/pdf",
            upsert: true,
          });

        if (!error && data) {
          const { data: publicUrlData } = this.supabase.storage
            .from(this.bucketName)
            .getPublicUrl(key);

          return {
            key,
            url: publicUrlData.publicUrl,
            size: pdfBuffer.length,
            contentType: "application/pdf",
          };
        }
      } catch (err) {
        console.warn("Supabase PDF upload failed, using memory store:", err);
      }
    }

    this.memoryStore.set(key, {
      content: pdfBuffer,
      contentType: "application/pdf",
    });
    return {
      key,
      url: `/api/storage?key=${encodeURIComponent(key)}`,
      size: pdfBuffer.length,
      contentType: "application/pdf",
    };
  }

  async getAsset(
    key: string,
  ): Promise<{ content: Buffer | string; contentType: string } | null> {
    if (this.supabase) {
      try {
        const { data, error } = await this.supabase.storage
          .from(this.bucketName)
          .download(key);

        if (!error && data) {
          const arrayBuffer = await data.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          return {
            content: buffer,
            contentType: data.type || "application/octet-stream",
          };
        }
      } catch (err) {
        console.warn("Supabase download asset error, checking memory:", err);
      }
    }

    const item = this.memoryStore.get(key);
    if (!item) return null;
    return item;
  }

  async getSnapshotContent(key: string): Promise<string | null> {
    if (this.supabase) {
      try {
        const { data, error } = await this.supabase.storage
          .from(this.bucketName)
          .download(key);

        if (!error && data) {
          return await data.text();
        }
      } catch (err) {
        console.warn("Supabase download error, checking memory:", err);
      }
    }

    const item = this.memoryStore.get(key);
    if (!item) return null;
    return typeof item.content === "string"
      ? item.content
      : item.content.toString("utf8");
  }

  async deleteFiles(keys: string[]): Promise<void> {
    if (!keys || keys.length === 0) return;

    if (this.supabase) {
      try {
        await this.supabase.storage.from(this.bucketName).remove(keys);
      } catch (err) {
        console.warn("Supabase storage delete files failed:", err);
      }
    }

    for (const key of keys) {
      this.memoryStore.delete(key);
    }
  }
}

export const storageService = new StorageServiceImpl();
