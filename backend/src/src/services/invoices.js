const { getDb } = require('./firebase');

async function nextInvoiceNumber(db) {
  const counterRef = db.collection('system').doc('invoice_counter');
  const doc = await counterRef.get();
  const current = doc.exists ? doc.data().count : 1000;
  await counterRef.set({ count: current + 1 });
  return `CA-${current + 1}`;
}

async function getCompanyConfig(db) {
  const snap = await db.collection('system').doc('company_config').get();
  return snap.exists ? snap.data() : { name:'Clean Attribution', address:'', city:'', country:'', vatNumber:'', email:'billing@cleanattribution.com', website:'cleanattribution.com', bankDetails:'', stripeLink:'', logoUrl:'' };
}

function generateInvoiceHTML(invoice, client, company) {
  const { invoiceNumber, period, amount, currency, lineItems, createdAt, dueDate } = invoice;
  const fmt = (val, cur) => { if (!cur) return val.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); try { return new Intl.NumberFormat('en-US',{style:'currency',currency:cur,minimumFractionDigits:2}).format(val); } catch { return `${cur} ${val.toFixed(2)}`; } };
  const billing = client.billingDetails || {};
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,sans-serif;font-size:13px;color:#1a1a1a;padding:48px}.header{display:flex;justify-content:space-between;margin-bottom:48px}.logo-name{font-size:20px;font-weight:700}.divider{height:1px;background:#e5e7eb;margin:28px 0}.parties{display:flex;justify-content:space-between;margin-bottom:40px}.party{width:45%}.party-label{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#9ca3af;margin-bottom:10px}.party-name{font-size:14px;font-weight:600;margin-bottom:4px}.party-detail{font-size:12px;color:#6b7280;line-height:1.6}table{width:100%;border-collapse:collapse;margin-bottom:24px}thead tr{border-bottom:2px solid #0f1117}th{text-align:left;padding:8px 0;font-size:10px;font-weight:600;text-transform:uppercase;color:#6b7280}td{padding:12px 0;font-size:13px}.totals{width:280px;margin-left:auto}.total-row{display:flex;justify-content:space-between;padding:6px 0;font-size:13px;border-bottom:1px solid #f3f4f6}.total-row.final{border-top:2px solid #0f1117;border-bottom:none;padding-top:10px;font-size:15px;font-weight:700}.payment-block{margin-top:40px;padding:20px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px}.footer{margin-top:48px;padding-top:20px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center}</style></head><body>
  <div class="header"><div><div class="logo-name">${company.name||'Clean Attribution'}</div><div style="font-size:11px;color:#6b7280;margin-top:3px">${company.website||'cleanattribution.com'}</div></div>
  <div style="text-align:right"><div style="font-size:26px;font-weight:700">Invoice</div><div style="font-size:13px;color:#6b7280">Number: <strong>${invoiceNumber}</strong></div><div style="font-size:13px;color:#6b7280;margin-top:3px">Issued: <strong>${new Date(createdAt).toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'})}</strong></div>${dueDate?`<div style="font-size:13px;color:#6b7280;margin-top:3px">Due: <strong>${new Date(dueDate).toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'})}</strong></div>`:''}</div></div>
  <div class="divider"></div>
  <div class="parties"><div class="party"><div class="party-label">From</div><div class="party-name">${company.name||'Clean Attribution'}</div><div class="party-detail">${[company.address,company.city,company.country].filter(Boolean).join(', ')}</div>${company.vatNumber?`<div class="party-detail">VAT: ${company.vatNumber}</div>`:''}<div class="party-detail">${company.email||''}</div></div>
  <div class="party"><div class="party-label">Bill to</div><div class="party-name">${billing.companyName||client.propertyName}</div>${billing.contactName?`<div class="party-detail">${billing.contactName}</div>`:''}<div class="party-detail">${[billing.address,billing.city,billing.country].filter(Boolean).join(', ')}</div>${billing.vatNumber?`<div class="party-detail">VAT: ${billing.vatNumber}</div>`:''}</div></div>
  <table><thead><tr><th>Description</th><th style="text-align:right;width:120px">Qty</th><th style="text-align:right;width:140px">Amount</th></tr></thead><tbody>${(lineItems||[]).map(item=>`<tr><td><div>${item.description}</div>${item.sub?`<div style="font-size:11px;color:#9ca3af;margin-top:3px">${item.sub}</div>`:''}</td><td style="text-align:right;color:#6b7280">${item.quantity||'—'}</td><td style="text-align:right;font-weight:500">${fmt(item.amount,currency)}</td></tr>`).join('')}</tbody></table>
  <div class="totals"><div class="total-row"><span style="color:#6b7280">Subtotal</span><span>${fmt(amount,currency)}</span></div><div class="total-row"><span style="color:#6b7280">Tax</span><span>—</span></div><div class="total-row final"><span>Total due</span><span>${fmt(amount,currency)}${!currency?' (currency per agreement)':''}</span></div></div>
  ${company.bankDetails||company.stripeLink?`<div class="payment-block"><div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#9ca3af;margin-bottom:12px">Payment details</div>${company.bankDetails?`<div style="font-size:12px;color:#4b5563;white-space:pre-line">${company.bankDetails}</div>`:''} ${company.stripeLink?`<div style="margin-top:8px;font-size:12px;color:#3b82f6">Pay by card: ${company.stripeLink}</div>`:''}</div>`:''}
  <div class="footer">${company.name||'Clean Attribution'} · ${company.website||'cleanattribution.com'} · ${company.email||'billing@cleanattribution.com'}<br>Thank you for your business.</div>
  </body></html>`;
}

async function generateMonthlyInvoice(clientId, monthKey) {
  const db = getDb();
  const [clientSnap, company] = await Promise.all([db.collection('clients').doc(clientId).get(), getCompanyConfig(db)]);
  if (!clientSnap.exists) throw new Error('Client not found');
  const client = clientSnap.data();
  const sessionsSnap = await db.collection('clients').doc(clientId).collection('sessions').where('billingMonth','==',monthKey).where('billed','==',false).get();
  if (sessionsSnap.empty) return null;
  const sessions = sessionsSnap.docs.map(d => d.data());
  const totalProtectedValue = sessions.reduce((s,e)=>s+(e.transactionValue||0),0);
  const sessionsWithValue = sessions.filter(s=>s.transactionValue).length;
  const currencies = sessions.filter(s=>s.currency).map(s=>s.currency);
  const dominantCurrency = currencies.length ? currencies.sort((a,b)=>currencies.filter(x=>x===b).length-currencies.filter(x=>x===a).length)[0] : null;
  let amount, lineItems;
  if (client.plan === 'commission') {
    amount = totalProtectedValue * 0.015;
    lineItems = [{ description: 'URL attribution protection — commission', sub: `${sessions.length} cleaned URLs · ${sessionsWithValue} with transaction value · 1.5%`, quantity: `${sessions.length} sessions`, amount }];
  } else {
    amount = 990;
    lineItems = [{ description: 'URL attribution protection — flat plan', sub: `${sessions.length} cleaned URLs · ${monthKey}`, quantity: '1 month', amount: 990 }];
  }
  if (amount <= 0) return null;
  const invoiceNumber = await nextInvoiceNumber(db);
  const now = new Date();
  const dueDate = new Date(now.getTime()+30*24*60*60*1000).toISOString();
  const period = new Date(monthKey+'-01').toLocaleString('en-US',{month:'long',year:'numeric'});
  const invoiceData = { clientId, invoiceNumber, period, monthKey, amount, currency: dominantCurrency, lineItems, status:'sent', createdAt: now.toISOString(), dueDate, sessionsCount: sessions.length, totalProtectedValue, propertyName: client.propertyName };
  invoiceData.htmlContent = generateInvoiceHTML(invoiceData, client, company);
  const invoiceRef = await db.collection('invoices').add(invoiceData);
  const batch = db.batch();
  sessionsSnap.docs.forEach(doc => batch.update(doc.ref, { billed: true, invoiceId: invoiceRef.id }));
  await batch.commit();
  return { id: invoiceRef.id, ...invoiceData };
}

async function sendInvoiceEmail(invoice, client) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) { console.log('RESEND_API_KEY not set'); return; }
  const db = getDb();
  const usersSnap = await db.collection('clients').doc(client.id).collection('users').get();
  const recipients = [...new Set([...usersSnap.docs.map(d=>d.data().email).filter(Boolean), client.billingDetails?.email].filter(Boolean))];
  if (!recipients.length) return;
  const fmt = (val,cur) => { if(!cur) return val.toLocaleString('en-US',{minimumFractionDigits:2})+' (currency per agreement)'; try{return new Intl.NumberFormat('en-US',{style:'currency',currency:cur,minimumFractionDigits:2}).format(val);}catch{return `${cur} ${val.toFixed(2)}`;} };
  try {
    await fetch('https://api.resend.com/emails', { method:'POST', headers:{'Authorization':`Bearer ${resendKey}`,'Content-Type':'application/json'}, body: JSON.stringify({ from:`Clean Attribution <billing@cleanattribution.com>`, to: recipients, subject:`Invoice ${invoice.invoiceNumber} — ${invoice.period} — ${fmt(invoice.amount,invoice.currency)}`, html:`<div style="font-family:-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px"><div style="font-size:18px;font-weight:700;margin-bottom:32px">Clean Attribution</div><div style="font-size:15px;font-weight:600;margin-bottom:8px">Invoice ${invoice.invoiceNumber}</div><div style="font-size:13px;color:#6b7280;margin-bottom:24px">Period: ${invoice.period}</div><div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:20px"><div style="display:flex;justify-content:space-between;border-top:1px solid #e5e7eb;padding-top:10px"><span style="font-size:13px;font-weight:600">Total due</span><span style="font-size:13px;font-weight:700">${fmt(invoice.amount,invoice.currency)}</span></div></div></div>` }) });
  } catch(err) { console.error('Email failed:',err); }
}

module.exports = { generateMonthlyInvoice, sendInvoiceEmail, generateInvoiceHTML, getCompanyConfig };
