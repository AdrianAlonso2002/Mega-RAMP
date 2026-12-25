export interface MediaInput {
  target: string;
  saved: string;
  backup: string;
  bytes: Buffer;
  sha: string;
}

export class MediaInputs {
  constructor(root?: string);
  load(): Promise<this>;
  prepare(relative: string): Promise<MediaInput>;
  publish(relative: string, input: MediaInput, output: Uint8Array): Promise<boolean>;
}
