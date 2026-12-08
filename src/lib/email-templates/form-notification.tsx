import React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  formLabel?: string
  subject?: string
  visitorEmail?: string
  fields?: Record<string, string | number>
}

const Email = ({ formLabel, subject, visitorEmail, fields }: Props) => {
  const rows = Object.entries(fields ?? {}).filter(
    ([key, value]) => !key.startsWith('_') && String(value).trim() !== '',
  )
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{subject || 'New website submission'}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>PeptideLabs</Text>
          <Heading style={heading}>New {formLabel || 'website'} submission</Heading>
          {subject ? <Text style={lead}>{subject}</Text> : null}
          <Hr style={rule} />
          {visitorEmail ? (
            <Section style={row}>
              <Text style={label}>Reply to</Text>
              <Text style={value}>{visitorEmail}</Text>
            </Section>
          ) : null}
          {rows.map(([key, val]) => (
            <Section key={key} style={row}>
              <Text style={label}>{key}</Text>
              <Text style={value}>{String(val)}</Text>
            </Section>
          ))}
          <Hr style={rule} />
          <Text style={footer}>
            This message was sent from a form on your PeptideLabs website. It is also saved in your admin
            area under Submissions.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => `New website submission: ${data['subject'] || data['formLabel'] || 'PeptideLabs'}`,
  displayName: 'Form submission notification',
  previewData: {
    formLabel: 'contact',
    subject: 'Contact form message',
    visitorEmail: 'researcher@example.com',
    fields: { Name: 'Jane Doe', Message: 'Do you offer bulk pricing on BPC-157?' },
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }
const container = { padding: '28px 25px', maxWidth: '560px' }
const brand = { color: '#1f3a8a', fontSize: '14px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' as const, margin: '0 0 8px' }
const heading = { color: '#14254f', fontSize: '22px', margin: '0 0 8px' }
const lead = { color: '#374151', fontSize: '15px', margin: '0' }
const rule = { borderColor: '#dbe7f5', margin: '20px 0' }
const row = { margin: '0 0 12px' }
const label = { color: '#6b7280', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.04em', margin: '0 0 2px' }
const value = { color: '#111827', fontSize: '15px', lineHeight: '22px', whiteSpace: 'pre-wrap' as const, margin: '0' }
const footer = { color: '#6b7280', fontSize: '12px', lineHeight: '18px', margin: '0' }
