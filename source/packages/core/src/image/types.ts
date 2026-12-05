export interface PreparedImage {
  bytes: Uint8Array;
  mime: 'image/jpeg';
  width: number;
  height: number;
}

export interface ImagePrep {
  prepare(bytes: Uint8Array, mime: string): Promise<PreparedImage>;
}
