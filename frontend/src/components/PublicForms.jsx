import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api, getErrorMessage } from "../api.js";
import { useAuth } from "../auth.jsx";

const emailSchema = z.string().email("Enter a valid email address.").max(254);
const quoteSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: emailSchema,
  phone: z.string().trim().min(7, "Enter a valid phone number.").max(30),
  service: z.string().min(1, "Choose a project type."),
  location: z.string().trim().min(2, "Enter the project location.").max(160),
  area: z.preprocess((value) => value === "" || value == null ? undefined : Number(value), z.number().positive("Area must be greater than zero.").optional()),
  budget: z.string().max(60),
  details: z.string().max(3000),
});
const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: emailSchema,
  phone: z.string().max(30),
  subject: z.string().max(120),
  message: z.string().trim().min(10, "Please share a little more detail (at least 10 characters).").max(3000),
});
const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.").max(128) });
const setupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: emailSchema,
  password: z.string().min(12, "Use at least 12 characters.").max(128),
  confirmation: z.string(),
  setupKey: z.string().min(24, "Enter the private setup key."),
}).refine((value) => value.password === value.confirmation, { path: ["confirmation"], message: "Passwords do not match." });

function Field({ label, name, register, error, required, ...props }) {
  return <label className="form-field"><span>{label}{required && <i> *</i>}</span><input {...register(name)} aria-invalid={Boolean(error)} {...props} />{error && <small className="field-error">{error}</small>}</label>;
}

function SelectField({ label, name, register, error, required, children }) {
  return <label className="form-field"><span>{label}{required && <i> *</i>}</span><select {...register(name)} aria-invalid={Boolean(error)}>{children}</select>{error && <small className="field-error">{error}</small>}</label>;
}

function TextAreaField({ label, name, register, error, required, ...props }) {
  return <label className="form-field"><span>{label}{required && <i> *</i>}</span><textarea {...register(name)} aria-invalid={Boolean(error)} {...props} />{error && <small className="field-error">{error}</small>}</label>;
}

function SubmitButton({ loading, children = "Send enquiry" }) {
  return <button className="button button-navy form-submit" type="submit" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={16} /> Sending…</> : <>{children} <ArrowRight size={15} /></>}</button>;
}

export function QuoteForm() {
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(quoteSchema), defaultValues: { name: "", email: "", phone: "", service: "", location: "", area: "", budget: "", details: "" } });
  const submit = async (values) => {
    setServerError("");
    setLoading(true);
    try {
      const { data } = await api.post("/quotes", values);
      setSuccessMessage(data.message);
      setSubmitted(true);
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };
  if (submitted) return <div className="form-success"><span><span className="success-check">✓</span></span><h3>Thank you for getting in touch.</h3><p>{successMessage || "Your project enquiry has been received."}</p></div>;
  return <form className="lead-form" onSubmit={handleSubmit(submit)} noValidate>
    <div className="form-row"><Field label="Your name" name="name" register={register} error={errors.name?.message} required autoComplete="name" placeholder="Full name" /><Field label="Email address" name="email" register={register} error={errors.email?.message} required autoComplete="email" type="email" placeholder="you@example.com" /></div>
    <div className="form-row"><Field label="Phone number" name="phone" register={register} error={errors.phone?.message} required autoComplete="tel" type="tel" placeholder="+91" /><SelectField label="Project type" name="service" register={register} error={errors.service?.message} required><option value="">Select a service</option><option>Residential construction</option><option>Villa / independent house</option><option>Commercial construction</option><option>Industrial construction</option><option>Renovation</option><option>Interior design</option><option>Architecture / planning</option><option>Project management</option><option>Other</option></SelectField></div>
    <div className="form-row"><Field label="Project location" name="location" register={register} error={errors.location?.message} required placeholder="Area, city or district" /><Field label="Approximate built-up area" name="area" register={register} error={errors.area?.message} type="number" min="1" placeholder="Square feet (optional)" /></div>
    <SelectField label="Indicative budget" name="budget" register={register} error={errors.budget?.message}><option value="">Prefer not to say</option><option>Under ₹25 lakh</option><option>₹25–50 lakh</option><option>₹50 lakh–₹1 crore</option><option>₹1–2 crore</option><option>₹2 crore+</option><option>To be discussed</option></SelectField>
    <TextAreaField label="A little about your project" name="details" register={register} error={errors.details?.message} rows={4} placeholder="What are you planning? Add any useful context about the site, scope or timing." />
    {serverError && <p className="form-server-error" role="alert">{serverError}</p>}
    <p className="privacy-note">By submitting, you agree that the company may use these details to respond to your enquiry.</p>
    <SubmitButton loading={loading} />
  </form>;
}

export function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(contactSchema), defaultValues: { name: "", email: "", phone: "", subject: "", message: "" } });
  const submit = async (values) => {
    setServerError("");
    setLoading(true);
    try {
      const { data } = await api.post("/contact", values);
      setSuccessMessage(data.message);
      setSubmitted(true);
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };
  if (submitted) return <div className="form-success"><span><span className="success-check">✓</span></span><h3>Your message is with us.</h3><p>{successMessage || "Thank you. Your message has been received."}</p></div>;
  return <form className="lead-form" onSubmit={handleSubmit(submit)} noValidate>
    <Field label="Your name" name="name" register={register} error={errors.name?.message} required autoComplete="name" placeholder="Full name" />
    <Field label="Email address" name="email" register={register} error={errors.email?.message} required autoComplete="email" type="email" placeholder="you@example.com" />
    <div className="form-row"><Field label="Phone (optional)" name="phone" register={register} error={errors.phone?.message} autoComplete="tel" type="tel" placeholder="+91" /><Field label="Subject (optional)" name="subject" register={register} error={errors.subject?.message} placeholder="How can we help?" /></div>
    <TextAreaField label="Message" name="message" register={register} error={errors.message?.message} required rows={5} placeholder="Write your message here…" />
    {serverError && <p className="form-server-error" role="alert">{serverError}</p>}
    <SubmitButton loading={loading} children="Send message" />
  </form>;
}

export function SignInForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const submit = async (values) => {
    setLoading(true);
    setServerError("");
    try {
      const user = await login(values.email, values.password);
      navigate(user.role === "client" ? "/portal" : "/admin", { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };
  return <form className="lead-form auth-form" onSubmit={handleSubmit(submit)} noValidate>
    <Field label="Email address" name="email" register={register} error={errors.email?.message} required type="email" autoComplete="username" placeholder="name@company.com" />
    <Field label="Password" name="password" register={register} error={errors.password?.message} required type="password" autoComplete="current-password" placeholder="Enter your password" />
    {serverError && <p className="form-server-error" role="alert">{serverError}</p>}
    <button className="button button-navy form-submit full-submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"} <ArrowRight size={15} /></button>
    <p className="auth-setup-hint">Setting up for the first time? <a href="/setup">Create the initial admin account</a>.</p>
  </form>;
}

export function SetupForm() {
  const { setup } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(setupSchema), defaultValues: { name: "", email: "", password: "", confirmation: "", setupKey: "" } });
  const submit = async ({ name, email, password, setupKey }) => {
    setServerError("");
    setLoading(true);
    try {
      await setup({ name, email, password }, setupKey);
      navigate("/admin", { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };
  return <form className="lead-form auth-form" onSubmit={handleSubmit(submit)} noValidate>
    <Field label="Administrator name" name="name" register={register} error={errors.name?.message} required autoComplete="name" />
    <Field label="Email address" name="email" register={register} error={errors.email?.message} required type="email" autoComplete="email" />
    <Field label="Private setup key" name="setupKey" register={register} error={errors.setupKey?.message} required type="password" autoComplete="off" />
    <Field label="Password (12+ characters)" name="password" register={register} error={errors.password?.message} required type="password" autoComplete="new-password" />
    <Field label="Confirm password" name="confirmation" register={register} error={errors.confirmation?.message} required type="password" autoComplete="new-password" />
    {serverError && <p className="form-server-error" role="alert">{serverError}</p>}
    <button className="button button-navy form-submit full-submit" disabled={loading}>{loading ? "Creating account…" : "Create administrator"} <ArrowRight size={15} /></button>
  </form>;
}
