const { ApiError } = require('../utils/helpers');

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Tiny declarative validator. Cleaned values are placed on req.valid.
 * rule: { type, required, min, max, enum, label, default, int, pattern, lower }
 */
function validate(schema) {
  return (req, res, next) => {
    const errors = {};
    const out = {};
    const body = req.body || {};
    for (const [key, rule] of Object.entries(schema)) {
      const label = rule.label || key;
      let v = body[key];
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
        if (rule.required) errors[key] = `${label} is required`;
        else if (rule.default !== undefined) out[key] = rule.default;
        continue;
      }
      switch (rule.type || 'string') {
        case 'string':
        case 'email': {
          if (typeof v !== 'string') { errors[key] = `${label} must be text`; break; }
          v = v.replace(CONTROL, '').trim();
          if (rule.type === 'email') {
            v = v.toLowerCase();
            if (!EMAIL.test(v) || v.length > 120) { errors[key] = 'Enter a valid email address'; break; }
          }
          if (rule.lower) v = v.toLowerCase();
          if (rule.min && v.length < rule.min) { errors[key] = `${label} must be at least ${rule.min} characters`; break; }
          if (rule.max && v.length > rule.max) { errors[key] = `${label} must be at most ${rule.max} characters`; break; }
          if (rule.pattern && !rule.pattern.test(v)) { errors[key] = rule.patternMsg || `${label} is invalid`; break; }
          out[key] = v;
          break;
        }
        case 'number': {
          const n = Number(v);
          if (!Number.isFinite(n)) { errors[key] = `${label} must be a number`; break; }
          if (rule.int && !Number.isInteger(n)) { errors[key] = `${label} must be a whole number`; break; }
          if (rule.min !== undefined && n < rule.min) { errors[key] = `${label} must be at least ${rule.min}`; break; }
          if (rule.max !== undefined && n > rule.max) { errors[key] = `${label} must be at most ${rule.max}`; break; }
          out[key] = n;
          break;
        }
        case 'date': {
          const d = new Date(v);
          if (Number.isNaN(d.getTime())) { errors[key] = `${label} must be a valid date`; break; }
          out[key] = d;
          break;
        }
        case 'enum': {
          if (!rule.enum.includes(v)) { errors[key] = `${label} must be one of: ${rule.enum.join(', ')}`; break; }
          out[key] = v;
          break;
        }
        case 'boolean': {
          out[key] = v === true || v === 'true' || v === '1' || v === 'on';
          break;
        }
        case 'objectId': {
          if (!/^[a-f\d]{24}$/i.test(String(v))) { errors[key] = `${label} is invalid`; break; }
          out[key] = String(v);
          break;
        }
        default:
          out[key] = v;
      }
    }
    if (Object.keys(errors).length) return next(new ApiError(422, Object.values(errors)[0], errors));
    req.valid = out;
    next();
  };
}

module.exports = validate;
