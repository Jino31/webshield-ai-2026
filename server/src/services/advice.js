// What the user should do next, based on the risk level.
const REPORT_INDIA = { label: 'Report at cybercrime.gov.in', url: 'https://cybercrime.gov.in' };
const REPORT_GOOGLE = { label: 'Report to Google Safe Browsing', url: 'https://safebrowsing.google.com/safebrowsing/report_phish/' };

function getAdvice({ level, factors }, domain) {
  if (level === 'high') {
    return {
      message: `Do not use ${domain}. ${factors[0]?.text || ''}. Never enter passwords, OTPs, UPI PINs or card details here.`,
      tips: [
        'Close the page and do not download anything from it.',
        'If you already entered bank or card details, call your bank immediately and block the card.',
        'If you lost money, call the national cyber-crime helpline 1930 as soon as possible.'
      ],
      actions: [REPORT_INDIA, REPORT_GOOGLE]
    };
  }
  if (level === 'medium') {
    return {
      message: `${domain} shows some warning signs. Be careful before entering any personal information.`,
      tips: [
        'Check the spelling of the address letter by letter.',
        'Open the official site by typing its address yourself instead of using this link.',
        'Never share OTPs — real banks and companies never ask for them.'
      ],
      actions: [REPORT_INDIA]
    };
  }
  return {
    message: `No major warning signs found for ${domain}.`,
    tips: ['Still double-check the address before entering passwords or payment details.'],
    actions: []
  };
}

module.exports = { getAdvice };
