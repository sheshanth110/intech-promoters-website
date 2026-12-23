import { Router } from "express";
import { z } from "zod";
import ContactMessage from "../models/ContactMessage.js";
import Quote from "../models/Quote.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { sendLeadNotification } from "../utils/mailer.js";
import { calculateQuotation } from "../utils/quotation.js";

const router = Router();
const email = z.string().email().max(254).transform((value) => value.toLowerCase());
const quoteSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  phone: z.string().trim().min(7).max(30),
  service: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(160),
  area: z.coerce.number().positive().optional(),
  budget: z.string().max(60).default(""),
  details: z.string().max(3000).default(""),
});
const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  phone: z.string().trim().max(30).default(""),
  subject: z.string().trim().max(120).default(""),
  message: z.string().trim().min(10).max(3000),
});
const quoteStatus = z.object({
  status: z.enum(["New", "Contacted", "Site visit", "Quoted", "Accepted", "Declined"]),
});
const quotationSchema = z.object({
  items: z.array(z.object({
    description: z.string().trim().min(2).max(180),
    quantity: z.coerce.number().positive(),
    unit: z.string().trim().min(1).max(30),
    unitPrice: z.coerce.number().min(0),
  })).min(1).max(50),
  taxRate: z.coerce.number().min(0).max(28),
  validUntil: z.coerce.date(),
  quotationNotes: z.string().max(2000).default(""),
});
const messageStatus = z.object({ status: z.enum(["New", "Replied", "Archived"]) });

router.post("/quotes", validate(quoteSchema), async (req, res) => {
  const quote = await Quote.create(req.body);
  try {
    const notified = await sendLeadNotification(
      "New project enquiry",
      `Name: ${quote.name}\nEmail: ${quote.email}\nPhone: ${quote.phone}\nService: ${quote.service}\nLocation: ${quote.location}\nProject area: ${quote.area || "Not provided"} sq ft\nBudget: ${quote.budget || "Not provided"}\n\n${quote.details}`,
    );
    if (!notified) return res.status(201).json({ message: "Your enquiry was saved. Email notifications are not configured; the team can review it in the project workspace." });
  } catch (error) {
    console.error("Quote was saved but notification email failed:", error.message);
    return res.status(502).json({ error: "Your enquiry was saved, but our email notification failed. Please call us if your request is urgent." });
  }
  return res.status(201).json({ message: "Thank you. Your project enquiry has been received." });
});

router.post("/contact", validate(contactSchema), async (req, res) => {
  const message = await ContactMessage.create(req.body);
  try {
    const notified = await sendLeadNotification("New website contact message", `${message.name} <${message.email}>\nPhone: ${message.phone || "Not provided"}\nSubject: ${message.subject || "General enquiry"}\n\n${message.message}`);
    if (!notified) return res.status(201).json({ message: "Your message was saved. Email notifications are not configured; the team can review it in the workspace." });
  } catch (error) {
    console.error("Contact message was saved but notification email failed:", error.message);
    return res.status(502).json({ error: "Your message was saved, but our email notification failed. Please call us if your request is urgent." });
  }
  return res.status(201).json({ message: "Thank you. Your message has been received." });
});

router.use(requireAuth, requireRole("admin", "staff"));
router.get("/quotes", async (_req, res) => res.json(await Quote.find().sort({ createdAt: -1 }).lean()));
router.patch("/quotes/:id", validate(quoteStatus), async (req, res) => {
  const quote = await Quote.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
  if (!quote) return res.status(404).json({ error: "Quote not found." });
  return res.json(quote);
});
router.put("/quotes/:id/quotation", validate(quotationSchema), async (req, res) => {
  const quote = await Quote.findById(req.params.id);
  if (!quote) return res.status(404).json({ error: "Quote request not found." });
  const quotation = calculateQuotation(req.body.items, req.body.taxRate);
  quote.quoteNumber ||= `IP-${new Date().getFullYear()}-${quote._id.toString().slice(-8).toUpperCase()}`;
  quote.items = quotation.items;
  quote.subtotal = quotation.subtotal;
  quote.taxRate = req.body.taxRate;
  quote.taxAmount = quotation.taxAmount;
  quote.total = quotation.total;
  quote.validUntil = req.body.validUntil;
  quote.quotationNotes = req.body.quotationNotes;
  quote.quotationPreparedAt = new Date();
  quote.quotationPreparedBy = req.user._id;
  quote.status = "Quoted";
  await quote.save();
  return res.json(quote);
});
router.get("/quotes/:id/pdf", async (req, res, next) => {
  const quote = await Quote.findById(req.params.id).lean();
  if (!quote) return res.status(404).json({ error: "Quote not found." });
  try {
    const PDFDocument = (await import("pdfkit")).default;
    const pdf = new PDFDocument({ size: "A4", margin: 56 });
    const filename = `${quote.quoteNumber || `intech-enquiry-${quote._id.toString()}`}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    pdf.on("error", next);
    pdf.pipe(res);
    pdf.fillColor("#14263d").fontSize(21).text("INTECH PROMOTERS");
    pdf.moveDown(0.3).fillColor("#c87942").fontSize(10).text(quote.quoteNumber ? "PROJECT QUOTATION" : "PROJECT ENQUIRY SUMMARY");
    pdf.moveDown(1.5).fillColor("#292d32").fontSize(11);
    const fields = [
      ["Reference", quote.quoteNumber || quote._id.toString()],
      ["Received", new Date(quote.createdAt).toLocaleDateString("en-IN")],
      ["Status", quote.status],
      ["Client", quote.name],
      ["Email", quote.email],
      ["Phone", quote.phone],
      ["Service", quote.service],
      ["Location", quote.location],
      ["Area", quote.area ? `${quote.area.toLocaleString("en-IN")} sq ft` : "Not provided"],
      ["Budget", quote.budget || "Not provided"],
    ];
    for (const [label, value] of fields) {
      pdf.fillColor("#72777e").text(label, { continued: true, width: 120 });
      pdf.fillColor("#292d32").text(String(value));
      pdf.moveDown(0.5);
    }
    if (quote.items?.length) {
      pdf.moveDown(0.8).fillColor("#14263d").fontSize(13).text("Scope and pricing");
      let tableY = pdf.y + 10;
      const bottom = pdf.page.height - pdf.page.margins.bottom;
      const drawTableHeader = () => {
        pdf.fillColor("#72777e").fontSize(9);
        pdf.text("Description", 56, tableY, { width: 250 });
        pdf.text("Qty", 310, tableY, { width: 55, align: "right" });
        pdf.text("Rate", 370, tableY, { width: 80, align: "right" });
        pdf.text("Amount", 455, tableY, { width: 84, align: "right" });
        tableY += 17;
        pdf.strokeColor("#d9dce0").moveTo(56, tableY).lineTo(539, tableY).stroke();
        tableY += 8;
      };
      drawTableHeader();
      for (const item of quote.items) {
        const descriptionHeight = pdf.heightOfString(item.description, { width: 245, fontSize: 9 });
        const rowHeight = Math.max(descriptionHeight, 13);
        if (tableY + rowHeight + 8 > bottom) {
          pdf.addPage();
          tableY = pdf.page.margins.top;
          drawTableHeader();
        }
        pdf.fillColor("#292d32").fontSize(9);
        pdf.text(item.description, 56, tableY, { width: 245 });
        pdf.text(`${item.quantity} ${item.unit}`, 310, tableY, { width: 55, align: "right" });
        pdf.text(formatINR(item.unitPrice), 370, tableY, { width: 80, align: "right" });
        pdf.text(formatINR(item.lineTotal), 455, tableY, { width: 84, align: "right" });
        tableY += rowHeight + 8;
      }
      pdf.y = tableY + 8;
      pdf.fillColor("#5f6670").fontSize(10).text(`Subtotal: ${formatINR(quote.subtotal)}`, { align: "right" });
      pdf.moveDown(0.3).text(`Tax (${quote.taxRate}%): ${formatINR(quote.taxAmount)}`, { align: "right" });
      pdf.moveDown(0.35).fillColor("#14263d").fontSize(13).text(`Total: ${formatINR(quote.total)}`, { align: "right" });
      pdf.moveDown(0.7).fillColor("#5f6670").fontSize(10).text(`Valid until: ${new Date(quote.validUntil).toLocaleDateString("en-IN")}`, { align: "right" });
      if (quote.quotationNotes) {
        pdf.moveDown(1).fillColor("#14263d").fontSize(11).text("Notes");
        pdf.moveDown(0.3).fillColor("#292d32").fontSize(10).text(quote.quotationNotes, { lineGap: 4 });
      }
      pdf.moveDown(1).fillColor("#777").fontSize(8).text("This quotation is subject to the agreed project scope, final written terms and applicable approvals. Tax values must be confirmed before issue.");
    } else {
      pdf.moveDown(0.7).fillColor("#14263d").fontSize(13).text("Project details");
      pdf.moveDown(0.5).fillColor("#292d32").fontSize(11).text(quote.details || "No additional details provided.", { lineGap: 5 });
      pdf.moveDown(2).fillColor("#777").fontSize(9).text("This document is an enquiry summary, not a quotation or contract.");
    }
    pdf.end();
  } catch (error) {
    next(error);
  }
});
router.get("/contact", async (_req, res) => res.json(await ContactMessage.find().sort({ createdAt: -1 }).lean()));
router.patch("/contact/:id", validate(messageStatus), async (req, res) => {
  const message = await ContactMessage.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
  if (!message) return res.status(404).json({ error: "Message not found." });
  return res.json(message);
});

export default router;

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(amount || 0);
}
