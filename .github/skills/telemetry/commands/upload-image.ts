/**
 * upload-image command
 */

import { uploadImage } from "../lib/ado-client";

export interface UploadImageArgs {
  imagePath: string;
  returnMarkdown?: boolean;
}

export async function cmdUploadImage(args: UploadImageArgs): Promise<string> {
  const fileName = args.imagePath.split(/[/\\]/).pop() || "image.png";
  
  console.log(`\n📤 Uploading: ${fileName}...`);
  
  const url = await uploadImage(args.imagePath);
  
  console.log(`✅ Uploaded successfully`);
  console.log(`URL: ${url}`);
  
  if (args.returnMarkdown) {
    const markdown = `![${fileName}](${url})`;
    console.log(`\nMarkdown:`);
    console.log(markdown);
    return markdown;
  }
  
  return url;
}
