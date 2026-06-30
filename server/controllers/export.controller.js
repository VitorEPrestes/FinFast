const { stringify } = require('csv-stringify')
const PDFDocument = require('pdfkit')
const prisma = require('../config/database')
const { buildDateOrStatementFilter, queryDate } = require('../utils/filters')

const MAX_EXPORT_ROWS = 10000

async function exportCSV(req, res, next) {
  try {
    const { startDate, endDate, type, categoryId, accountId, isFuture, q } = req.query
    const parsedStartDate = queryDate(startDate)
    const parsedEndDate = queryDate(endDate, true)
    const search = typeof q === 'string' ? q.trim().substring(0, 200) : ''
    const andConditions = []
    const dateFilter = buildDateOrStatementFilter(parsedStartDate, parsedEndDate)
    if (dateFilter.OR) andConditions.push(dateFilter)
    if (search) {
      andConditions.push({
        OR: [
          { description: { contains: search, mode: 'insensitive' } },
          { notes: { contains: search, mode: 'insensitive' } },
          { category: { is: { name: { contains: search, mode: 'insensitive' } } } },
          { account: { is: { name: { contains: search, mode: 'insensitive' } } } },
        ],
      })
    }
    const where = {
      userId: req.userId,
      deletedAt: null,
      ...(type && { type }),
      ...(categoryId && { categoryId }),
      ...(accountId && { accountId }),
      ...(isFuture !== undefined && { isFuture: isFuture === 'true' }),
      ...(andConditions.length > 0 && { AND: andConditions }),
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: { category: true, account: true },
      orderBy: { date: 'desc' },
      take: MAX_EXPORT_ROWS,
    })

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="finfast-export.csv"')
    if (transactions.length === MAX_EXPORT_ROWS) {
      res.setHeader('X-Export-Truncated', `Resultado limitado a ${MAX_EXPORT_ROWS} registros`)
    }

    // BOM for Excel UTF-8 compatibility
    res.write('﻿')

    const stringifier = stringify({
      header: true,
      columns: {
        date: 'Data',
        type: 'Tipo',
        description: 'Descricao',
        amount: 'Valor',
        category: 'Categoria',
        account: 'Conta',
        tags: 'Tags',
        notes: 'Observacoes',
      },
    })
    stringifier.pipe(res)

    for (const tx of transactions) {
      stringifier.write({
        date: tx.date.toISOString().slice(0, 10),
        type: tx.type === 'INCOME' ? 'Receita' : 'Despesa',
        description: (tx.description || '').replace(/[\r\n]+/g, ' '),
        amount: Number(tx.amount).toFixed(2),
        category: tx.category?.name || '',
        account: tx.account?.name || '',
        tags: tx.tags.join(', '),
        notes: (tx.notes || '').replace(/[\r\n]+/g, ' '),
      })
    }
    stringifier.end()
  } catch (err) { next(err) }
}

async function exportPDF(req, res, next) {
  try {
    const now = new Date()
    const month = Number(req.query.month) || (now.getMonth() + 1)
    const year = Number(req.query.year) || now.getFullYear()
    const start = new Date(year, month - 1, 1)
    const end = new Date(year, month, 0, 23, 59, 59)

    const dateFilter = buildDateOrStatementFilter(start, end)
    const [transactions, agg] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: req.userId, deletedAt: null, ...dateFilter },
        include: { category: true, account: true },
        orderBy: { date: 'asc' },
        take: MAX_EXPORT_ROWS,
      }),
      prisma.transaction.groupBy({
        by: ['type'],
        where: { userId: req.userId, deletedAt: null, isFuture: false, ...dateFilter },
        _sum: { amount: true },
      }),
    ])

    const income = Number(agg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
    const expense = Number(agg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="finfast-${year}-${String(month).padStart(2, '0')}.pdf"`)

    const doc = new PDFDocument({ margin: 40, size: 'A4' })
    doc.pipe(res)

    doc.fontSize(20).font('Helvetica-Bold').text('FinFast', { align: 'center' })
    doc.fontSize(12).font('Helvetica').text(`Relatorio ${String(month).padStart(2, '0')}/${year}`, { align: 'center' })
    doc.moveDown()

    doc.font('Helvetica-Bold').text('Resumo do Mes')
    doc.font('Helvetica')
    doc.text(`Receitas: R$ ${income.toFixed(2)}`)
    doc.text(`Despesas: R$ ${expense.toFixed(2)}`)
    doc.text(`Saldo: R$ ${(income - expense).toFixed(2)}`)
    doc.moveDown()

    doc.font('Helvetica-Bold').text('Transacoes')
    doc.moveDown(0.5)

    const pageBottom = doc.page.height - doc.page.margins.bottom - 30

    for (const tx of transactions) {
      if (doc.y > pageBottom) {
        doc.addPage()
      }
      const sign = tx.type === 'INCOME' ? '+' : '-'
      const color = tx.type === 'INCOME' ? '#16a34a' : '#dc2626'
      doc
        .font('Helvetica')
        .fillColor('#111')
        .text(`${tx.date.toISOString().slice(0, 10)}  ${tx.description || tx.category?.name || ''}`, { continued: true })
        .fillColor(color)
        .text(`  ${sign}R$ ${Number(tx.amount).toFixed(2)}`, { align: 'right' })
        .fillColor('#111')
    }

    doc.end()
  } catch (err) { next(err) }
}

module.exports = { exportCSV, exportPDF }
