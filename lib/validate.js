// Checks the booking form. Used in the browser (to show messages) and on
// the server (so a bad request can never create an order).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContact(contact = {}, consents = {}) {
  const errors = {};
  const name = String(contact.name || '').trim();
  const phone = String(contact.phone || '').trim();
  const email = String(contact.email || '').trim();
  const phoneDigits = phone.replace(/\D/g, '');

  if (!name) errors.name = 'Please enter your name.';
  else if (name.length > 100) errors.name = 'Please shorten your name.';

  if (!phone && !email) {
    errors.phone = 'Please give a phone number or an email so the clinic can reach you.';
  }
  if (phone && (phoneDigits.length < 7 || phoneDigits.length > 15)) {
    errors.phone = 'Please check your phone number.';
  }
  if (email && (!EMAIL_RE.test(email) || email.length > 200)) {
    errors.email = 'Please check your email address.';
  }
  if (contact.preferredContact === 'email' && !email) {
    errors.email = 'Add an email, or pick text or call.';
  }
  if ((contact.preferredContact === 'text' || contact.preferredContact === 'call') && !phone && email) {
    errors.phone = 'Add a phone number, or pick email.';
  }
  if (String(contact.notes || '').length > 1000) errors.notes = 'Please keep this under 1,000 characters.';

  if (!consents.estimateUnderstood) {
    errors.estimateUnderstood = 'Please confirm you understand this is an estimate.';
  }
  if (!consents.contactAllowed) {
    errors.contactAllowed = 'Please allow the clinic to contact you about this request.';
  }
  return errors;
}
