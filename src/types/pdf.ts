export type PageRotation = 0 | 90 | 180 | 270;

export interface SourceFile {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

export interface PageRef {
  id: string;
  fileId: string;
  pageIndex: number;
  rotation: PageRotation;
}
