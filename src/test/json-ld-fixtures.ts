import type { Certification } from '@/domain/certification';
import type { JsonLdInput } from '@/lib/json-ld';

export const certification = {
  id: 'gcp-cdl',
  name: 'Cloud Digital Leader',
  issuer: 'Google Cloud',
  status: 'achieved',
  date: '2024-11',
  verifyUrl: 'https://www.credly.com/badges/exemple/public_url',
} as Certification;

const plannedCertification = {
  id: 'aws-aif-c01',
  name: 'AWS Certified AI Practitioner',
  issuer: 'Amazon Web Services',
  status: 'planned',
} as Certification;

export const jsonLdInput: JsonLdInput = {
  lang: 'fr',
  path: '/fr/',
  title: 'Paul Perigault | Apprenti DevOps',
  description: 'Portfolio',
  jobTitle: 'Apprenti DevOps',
  summary: 'Paul Perigault est apprenti DevOps chez WeVii.',
  imageUrl: 'https://paulperigault.fr/_astro/photo.webp',
  skills: ['Docker', 'Terraform'],
  dateModified: '2026-12-07T10:00:00.000Z',
  certifications: [certification, plannedCertification],
  projectNames: ['GetUrlCloudRun'],
};
