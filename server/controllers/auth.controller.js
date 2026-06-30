const { z } = require('zod')
const authService = require('../services/auth.service')

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
}

const registerSchema = z.object({
  name: z.string().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(8).max(100),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(100),
})

async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body)
    const user = await authService.register(data)
    res.status(201).json({ message: 'Conta criada com sucesso', user })
  } catch (err) { next(err) }
}

async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body)
    const { accessToken, refreshToken, user } = await authService.login(data)
    res.cookie('refreshToken', refreshToken, COOKIE_OPTS)
    res.json({ accessToken, user })
  } catch (err) { next(err) }
}

async function logout(req, res, next) {
  try {
    const rt = req.cookies?.refreshToken
    await authService.logout(rt)
    res.clearCookie('refreshToken')
    res.json({ message: 'Sessão encerrada' })
  } catch (err) { next(err) }
}

async function refresh(req, res, next) {
  try {
    const rt = req.cookies?.refreshToken
    const { accessToken, user } = await authService.refresh(rt)
    res.json({ accessToken, user })
  } catch (err) { next(err) }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body)
    await authService.forgotPassword({ email })
    res.json({ message: 'Se o e-mail existir, um link de recuperação será enviado' })
  } catch (err) { next(err) }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password } = z.object({
      token: z.string().min(1).max(128),
      password: z.string().min(8).max(100),
    }).parse(req.body)
    await authService.resetPassword({ token, password })
    res.json({ message: 'Senha redefinida com sucesso' })
  } catch (err) { next(err) }
}

async function verifyEmail(req, res, next) {
  try {
    const token = z.string().min(1).max(128).parse(req.params.token)
    await authService.verifyEmail(token)
    res.json({ message: 'E-mail verificado com sucesso' })
  } catch (err) { next(err) }
}

module.exports = { register, login, logout, refresh, forgotPassword, resetPassword, verifyEmail }
