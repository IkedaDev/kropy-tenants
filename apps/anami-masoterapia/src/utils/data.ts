import type { FeatureHotel } from "../domain/models/FeatureHotel";

export interface HeroSectionData {
  accent: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
  badgeText: string;
  linkText: string;
  linkHref: string;
}

export interface BioSectionData {
  name: string;
  subtitle: string;
  description: string;
  descriptionHtml?: string;
  signature: string;
  imageUrl: string;
  imageAlt: string;
}

export interface ServicesSectionData {
  subtitle: string;
  title: string;
}

export interface HotelSectionData {
  title: string;
  description: string;
  descriptionHtml?: string;
  imageUrl: string;
  imageAlt: string;
  features: FeatureHotel[];
}

export interface CtaSectionData {
  tag: string;
  title: string;
  text: string;
  buttonText: string;
  imageUrl: string;
  imageAlt: string;
  phone: string;
}

export interface ContactSectionData {
  tag: string;
  title: string;
  subtitle: string;
  phone: string;
  email: string;
  instagram: string;
  address: string;
}

export interface LandingSectionsData {
  hero: HeroSectionData;
  bio: BioSectionData;
  services: ServicesSectionData;
  hotel: HotelSectionData;
  cta: CtaSectionData;
  contact: ContactSectionData;
}

export function toWhatsappPhone(
  phone: string,
  fallback = "56963564897"
): string {
  const digits = phone.replace(/\D+/g, "");
  return digits.length > 0 ? digits : fallback;
}

export function toTelPhone(
  phone: string,
  fallback = "+56963564897"
): string {
  const digits = phone.replace(/\D+/g, "");
  return digits.length > 0 ? `+${digits}` : fallback;
}

export const hotelFeatures: FeatureHotel[] = [
  { icon: "renovacion", label: "Renovación" },
  { icon: "alivio", label: "Alivio" },
  { icon: "vitalidad", label: "Vitalidad" },
];

export const contactInfo: ContactSectionData = {
  tag: "¿Hablamos?",
  title: "Ponte en contacto",
  subtitle: "Estamos aquí para acompañarte en tu camino al bienestar.",
  phone: "+56 9 6356 4897",
  email: "annetesepulvedal@gmail.com",
  instagram: "@anami_masoterapia_",
  address: "Newuen Antu 962, Temuco / Manuel Ladino Curiqueo 1212, Padre las Casas",
};

export const defaultLandingSections: LandingSectionsData = {
  hero: {
    accent: "Natural",
    title: "Bienestar y equilibrio",
    subtitle:
      "Masoterapia profesional en Temuco y Padre las Casas. Un espacio diseñado para reconectar con tu cuerpo.",
    imageUrl: "https://i.imgur.com/G48cSaP.jpeg",
    imageAlt: "Anami Masoterapia Hero",
    badgeText: "Relax &\nRenew",
    linkText: "Conoce más",
    linkHref: "#servicios",
  },
  bio: {
    name: "Hola, soy Anette",
    subtitle: "Masoterapeuta Certificada",
    description:
      "El masaje no es solo una técnica, es una forma de comunicación silenciosa. Con 3 años de experiencia, me dedico a crear espacios de pausa en un mundo acelerado, especializándome en aliviar la tensión crónica y restaurar la vitalidad.",
    signature: "Anette L.",
    imageUrl: "/images/p2-s2-1.jpeg",
    imageAlt:
      "Anette L., masoterapeuta certificada de Anami Masoterapia en Temuco y Padre las Casas",
  },
  services: {
    subtitle: "Servicios Destacados",
    title: "Encuentra el masaje perfecto para ti",
  },
  hotel: {
    title: "Experiencia Tierra del Sur",
    description:
      "Complementa tu estadía con un masaje express. Sesiones diseñadas para revitalizar tu energía después de un día de turismo o spa. El complemento perfecto para tu descanso.",
    imageUrl:
      "https://raw.githubusercontent.com/IkedaDev/anami-masoterapia-old/refs/heads/main/src/assets/images/p3-s1-1.jpg",
    imageAlt: "Experiencia Tierra del Sur",
    features: hotelFeatures,
  },
  cta: {
    tag: "Experiencia Wellness",
    title: "Reserva tu momento",
    text: "Regálate un respiro y desconecta del estrés diario. Un espacio diseñado para tu bienestar total.",
    buttonText: "Agendar ahora",
    imageUrl: "https://i.imgur.com/d3kIHg2.jpeg",
    imageAlt: "Relajación Anami",
    phone: toWhatsappPhone(contactInfo.phone),
  },
  contact: contactInfo,
};
