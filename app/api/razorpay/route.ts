import {webhook} from '../../../backend/services/payment.js'
export const runtime='nodejs'
export async function POST(req:Request){return webhook(req)}
