import { Router, Request, Response } from 'express'
import axios from 'axios'
import FormData from 'form-data'
import multer from 'multer'

const router = Router()
const upload = multer({ storage: multer.memoryStorage() })
const uploadImage = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'image', maxCount: 1 },
])

const getMlServiceUrl = () => {
  const url = process.env.ML_SERVICE_URL

  if (!url) {
    throw new Error('ML_SERVICE_URL not found in environment variables')
  }

  return url.replace(/\/+$/, '')
}

router.get('/model-status', async (_req: Request, res: Response) => {
  try {
    const response = await axios.get(`${getMlServiceUrl()}/model_status`, { timeout: 10000 })
    return res.status(response.status).json(response.data)
  } catch (error: any) {
    console.error('ML readiness check failed:', error?.message || error)
    if (error?.response) {
      return res.status(error.response.status).json({
        model_loaded: false,
        error: error.response.data?.detail || error.response.data?.error || 'ML service readiness check failed',
      })
    }
    const missingUrl = error instanceof Error && error.message.includes('ML_SERVICE_URL not found')
    return res.status(503).json({
      model_loaded: false,
      error: missingUrl
        ? 'Handwriting analysis is not configured on the backend.'
        : 'The handwriting analysis service could not be reached.',
    })
  }
})

router.post('/predict', uploadImage, async (req: Request, res: Response) => {
  try {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined
    const image = files?.file?.[0] || files?.image?.[0]

    if (!image) {
      return res.status(400).json({ error: 'Image file is required' })
    }

    const form = new FormData()
    form.append('file', image.buffer, {
      filename: image.originalname,
      contentType: image.mimetype,
    })

    const response = await axios.post(`${getMlServiceUrl()}/predict`, form, {
      headers: form.getHeaders(),
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 30000,
    })

    return res.status(response.status).json(response.data)
  } catch (error: any) {
    console.error('Prediction proxy error:', error?.message || error)

    if (error?.response) {
      return res.status(error.response.status).json(error.response.data)
    }

    const missingUrl = error instanceof Error && error.message.includes('ML_SERVICE_URL not found')
    return res.status(503).json({
      error: missingUrl
        ? 'Handwriting analysis is not configured on the backend.'
        : 'The handwriting analysis service could not be reached. Please try again later.',
    })
  }
})

export default router
