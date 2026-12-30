import {detectEmailDomainTypo} from '../email-domain-typo';
import {validateRegisterForm} from '../register-validation';

const form = {firstName: 'Andi', lastName: 'Wijaya', email: 'andi@example.org', password: 'secret', confirmation: 'secret'};

it.each(['081234567890', '81234567890', '6281234567890', '+62 812-3456-7890'])('accepts %s at registration', phone => {
  expect(validateRegisterForm({...form, phone}).phone).toBeUndefined();
});

it.each(['021234567890', '6281234567', '6281234567890123'])('rejects %s at registration', phone => {
  expect(validateRegisterForm({...form, phone}).phone).toBeTruthy();
});

it.each([
  ['gmial.com', 'gmail.com'],
  ['gmai.con', 'gmail.com'],
  ['yahoo.co.di', 'yahoo.co.id'],
  ['outlok.com', 'outlook.com'],
  ['gmail.co.id', 'gmail.com'],
])('suggests a correction for %s without changing the username', (domain, expected) => {
  expect(detectEmailDomainTypo('Andi+jobs@' + domain)?.suggestedEmail).toBe('Andi+jobs@' + expected);
});

it.each(['andi@gmail.com', 'andi@YAHOO.CO.ID', 'andi@company.org', 'andi@', ''])('leaves %s alone', email => {
  expect(detectEmailDomainTypo(email)).toBeNull();
});
