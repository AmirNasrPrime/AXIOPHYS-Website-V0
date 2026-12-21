(() => {
  const endpoint = 'https://cezmcskxx2.execute-api.us-east-1.amazonaws.com/contact';
  const inquiry = new URLSearchParams(location.search).get('inquiry');

  for (const form of document.querySelectorAll('[data-contact-form]')) {
    // Authorized investor pages may also load this script through their template.
    if (form.hasAttribute('data-contact-ready')) continue;
    form.setAttribute('data-contact-ready', '');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[role="status"]');
    const inquiryField = form.elements.namedItem('inquiry');
    if (['corporate', 'technical'].includes(inquiry) && inquiryField && !inquiryField.value) {
      inquiryField.value = inquiry;
    }

    const topic = new URLSearchParams(location.search).get('topic');
    const subject = form.elements.namedItem('subject');
    if (subject && !subject.value && topic === 'prime-life') {
      subject.value = inquiry === 'technical' ? 'PRIME-Life private demonstration' : 'PRIME-Life partnership';
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled || !form.reportValidity()) return;

      const fields = new FormData(form);
      const payload = Object.fromEntries(fields.entries());
      const partnership = form.hasAttribute('data-partnership-form');
      const investor = form.hasAttribute('data-investor-form');
      const buttonContent = [...button.childNodes];
      if (investor) payload.organization = String(payload.organization || '').trim() || 'Independent';
      if (partnership || investor) {
        const interests = fields.getAll('interest');
        const description = String(fields.get('message') || '').trim();
        payload.message = [
          (investor ? 'Investor type: ' : 'Organization type: ') + fields.get('organization_type'),
          (investor ? 'Investment interests: ' : 'Collaboration interests: ') + (interests.length ? interests.join(', ') : 'Open to discussion'),
          'Introductory meeting requested: ' + (fields.get('meeting') === 'yes' ? 'Yes' : 'No'),
          '',
          description,
        ].join('\n');
        delete payload.organization_type;
        delete payload.interest;
        delete payload.meeting;
      }
      button.disabled = true;
      button.textContent = 'Sending…';
      status.textContent = '';
      status.classList.remove('contact-form__status--error');

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'The message could not be sent. Please try again.');
        form.reset();
        status.textContent = result.message;
      } catch (error) {
        status.textContent = error.message || 'The message could not be sent. Please try again.';
        status.classList.add('contact-form__status--error');
      } finally {
        button.disabled = false;
        button.replaceChildren(...buttonContent);
      }
    });
  }
})();
