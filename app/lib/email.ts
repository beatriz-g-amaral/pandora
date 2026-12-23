import nodemailer from "nodemailer";
import { MARCA } from "./marca";

export const emailDisponivel = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export async function enviarEmail(para: string, assunto: string, texto: string) {
  const porta = Number(process.env.SMTP_PORT || 465);
  await nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: porta, secure: porta === 465, requireTLS: porta !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000,
  }).sendMail({ from: { name: MARCA, address: process.env.EMAIL_DE || process.env.SMTP_USER! }, to: { name: "", address: para }, subject: assunto, text: texto });
}
