import { v2 as cloudinary } from 'cloudinary'
import { config } from '@hr/config'

cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
})

export async function uploadToCloudinary(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const safeName = fileName.replace(/\.[^/.]+$/, '').replace(/\s+/g, '_')

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'hr-resumes',
        public_id: `${Date.now()}-${safeName}`,
        resource_type: 'raw', // for PDFs and docs
      },
      (error, result) => {
        if (error) return reject(error)
        resolve(result!.secure_url)
      }
    )

    uploadStream.end(buffer)
  })
}
