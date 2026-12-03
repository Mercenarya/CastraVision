export function policyRulesFor(error, field) {
  if (error?.code !== 'CONTENT_POLICY_BLOCKED') return []
  const names = [field, { legalEntity: 'legal_entity', business_name: 'name', target_customers: 'target_customer', body: 'description' }[field]].filter(Boolean)
  return [...new Set(Object.entries(error.details?.fieldErrors || {}).filter(([key]) => !field || names.some(name => key === name || key.endsWith('.' + name))).flatMap(([, rules]) => Array.isArray(rules) ? rules : []))]
}
