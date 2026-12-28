import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { copy, languages, services, type Lang } from "@/lib/content";
import { Website } from "@/components/website";
import { getFirmBrand } from "@/lib/server/firm-brand";
import { appointmentModes, type AppointmentMode } from "@/lib/appointments";
const routes = [
  "",
  "services",
  "about",
  "contact",
  "start",
  "appointments",
  "secretary",
  "quote",
  "login",
  "register",
  "portal",
  "portal/cases",
  "portal/documents",
  "portal/messages",
  "portal/notifications",
  "admin",
  "admin/clients",
  "admin/cases",
  "admin/quotes",
  ...services.map((s) => `services/${s.slug}`),
];
export function generateStaticParams() {
  return languages.flatMap((lang) =>
    routes.map((route) => ({ lang, slug: route ? route.split("/") : [] })),
  );
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: Lang; slug?: string[] }>;
}): Promise<Metadata> {
  const { lang, slug = [] } = await params;
  const t = copy[lang];
  if (!t) return {};
  const route = slug.join("/");
  const service = services.find((s) => route === `services/${s.slug}`);
  const brand = getFirmBrand();
  const title =
    service?.[lang].title ??
    {
      "": t.home,
      services: t.nav[1],
      about: t.nav[2],
      contact: t.nav[3],
      start: lang === "el" ? "Ψηφιακή εξυπηρέτηση" : "Digital legal assistance",
      appointments: lang === "el" ? "Ραντεβού" : "Appointments",
      secretary: lang === "el" ? "Γραμματεία" : "Secretary",
      quote: t.quote,
      login: t.login,
      register: t.register,
    }[route] ??
    t.dashboard;
  return {
    title: `${title} | ${brand.name}`,
    description: service?.[lang].desc ?? t.intro,
    metadataBase: new URL(brand.publicUrl),
    alternates: {
      canonical: `/${lang}/${route}`,
      languages: { el: `/el/${route}`, en: `/en/${route}` },
    },
    robots:
      route.startsWith("portal") || route.startsWith("admin") || route === "secretary"
        ? { index: false, follow: false }
        : undefined,
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ lang: Lang; slug?: string[] }>;
  searchParams: Promise<{ service?: string; mode?: string }>;
}) {
  const { lang, slug = [] } = await params;
  const route = slug.join("/");
  if (!routes.includes(route)) notFound();
  const { service, mode } = await searchParams;
  return (
    <Website
      brandName={getFirmBrand().name}
      lang={lang}
      route={route}
      initialMode={appointmentModes.includes(mode as AppointmentMode) ? mode as AppointmentMode : undefined}
      initialService={
        services.some((s) => s.slug === service) ? service : undefined
      }
    />
  );
}
