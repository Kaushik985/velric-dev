import { Blueprint } from '@/types/blueprint';

export const formStateMachine: Blueprint = {
  id: 'bp_form_state_machine_001',
  name: 'Form State Machine',
  slug: 'form-state-machine',
  description: 'A finite state machine for form management with validation, submission states, and guard conditions. Tests state management patterns and transition logic.',

  category: 'frontend',
  subcategory: 'state-management',
  language: 'javascript',
  framework: undefined,
  difficulty: 'intermediate',

  code: `/**
 * Form State Machine
 * Manages form lifecycle: idle -> editing -> validating -> submitting -> success/error
 */

class FormStateMachine {
  constructor(config = {}) {
    this.state = 'idle';
    this.context = {
      values: config.initialValues || {},
      errors: {},
      touched: {},
      submitCount: 0,
      isValid: false,
    };

    this.validators = config.validators || {};
    this.onSubmit = config.onSubmit || (() => Promise.resolve());
    this.onStateChange = config.onStateChange || (() => {});

    // Define valid transitions
    this.transitions = {
      idle: ['editing'],
      editing: ['validating', 'idle'],
      validating: ['editing', 'submitting'],
      submitting: ['success', 'error'],
      success: ['idle', 'editing'],
      error: ['editing', 'idle'],
    };
  }

  /**
   * Get current state
   */
  getState() {
    return {
      state: this.state,
      ...this.context,
    };
  }

  /**
   * Check if transition is valid
   */
  canTransition(toState) {
    const validTransitions = this.transitions[this.state];
    return validTransitions && validTransitions.includes(toState);
  }

  /**
   * Transition to new state
   */
  transition(toState) {
    if (!this.canTransition(toState)) {
      throw new Error(\`Invalid transition from \${this.state} to \${toState}\`);
    }

    const prevState = this.state;
    this.state = toState;
    this.onStateChange(prevState, toState, this.context);
  }

  /**
   * Update a field value
   */
  setFieldValue(field, value) {
    if (this.state === 'submitting') {
      return; // Ignore changes during submission
    }

    if (this.state === 'idle') {
      this.transition('editing');
    }

    this.context.values[field] = value;
    this.context.touched[field] = true;

    // Clear field error on change
    if (this.context.errors[field]) {
      delete this.context.errors[field];
    }
  }

  /**
   * Set multiple field values
   */
  setValues(values) {
    for (const [field, value] of Object.entries(values)) {
      this.setFieldValue(field, value);
    }
  }

  /**
   * Validate a single field
   */
  validateField(field) {
    const validator = this.validators[field];
    if (!validator) return null;

    const value = this.context.values[field];
    const error = validator(value, this.context.values);

    if (error) {
      this.context.errors[field] = error;
    } else {
      delete this.context.errors[field];
    }

    return error;
  }

  /**
   * Validate all fields
   */
  validate() {
    if (this.state !== 'editing') {
      throw new Error('Can only validate in editing state');
    }

    this.transition('validating');

    const errors = {};
    let hasErrors = false;

    for (const field of Object.keys(this.validators)) {
      const error = this.validators[field](
        this.context.values[field],
        this.context.values
      );

      if (error) {
        errors[field] = error;
        hasErrors = true;
      }
    }

    this.context.errors = errors;
    this.context.isValid = !hasErrors;

    if (hasErrors) {
      this.transition('editing');
      return false;
    }

    return true;
  }

  /**
   * Submit the form
   */
  async submit() {
    // Must be in validating state with no errors
    if (this.state !== 'validating') {
      throw new Error('Must validate before submitting');
    }

    if (!this.context.isValid) {
      this.transition('editing');
      return { success: false, errors: this.context.errors };
    }

    this.transition('submitting');
    this.context.submitCount++;

    try {
      const result = await this.onSubmit(this.context.values);

      this.transition('success');

      return { success: true, data: result };
    } catch (error) {
      this.context.errors._form = error.message || 'Submission failed';
      this.transition('error');

      return { success: false, error: error.message };
    }
  }

  /**
   * Reset form to initial state
   */
  reset(initialValues = {}) {
    this.state = 'idle';
    this.context = {
      values: initialValues,
      errors: {},
      touched: {},
      submitCount: 0,
      isValid: false,
    };
  }

  /**
   * Helper: Check if form is dirty
   */
  isDirty() {
    return Object.keys(this.context.touched).length > 0;
  }

  /**
   * Helper: Check if specific field is touched
   */
  isTouched(field) {
    return !!this.context.touched[field];
  }

  /**
   * Helper: Get field error
   */
  getFieldError(field) {
    return this.context.errors[field] || null;
  }

  /**
   * Helper: Check if form is submitting
   */
  isSubmitting() {
    return this.state === 'submitting';
  }

  /**
   * Helper: Check if form submitted successfully
   */
  isSuccess() {
    return this.state === 'success';
  }

  /**
   * Helper: Check if form has submission error
   */
  isError() {
    return this.state === 'error';
  }
}

module.exports = { FormStateMachine };`,

  codeFilename: 'formStateMachine.js',

  testCode: `const { FormStateMachine } = require('./formStateMachine');

describe('FormStateMachine', () => {
  let form;

  beforeEach(() => {
    form = new FormStateMachine({
      initialValues: { email: '', password: '' },
      validators: {
        email: (value) => {
          if (!value) return 'Email is required';
          if (!value.includes('@')) return 'Invalid email';
          return null;
        },
        password: (value) => {
          if (!value) return 'Password is required';
          if (value.length < 8) return 'Password must be 8+ characters';
          return null;
        },
      },
    });
  });

  describe('Initial State', () => {
    test('should start in idle state', () => {
      expect(form.getState().state).toBe('idle');
    });

    test('should have initial values', () => {
      expect(form.getState().values).toEqual({ email: '', password: '' });
    });

    test('should have empty errors and touched', () => {
      expect(form.getState().errors).toEqual({});
      expect(form.getState().touched).toEqual({});
    });
  });

  describe('Field Changes', () => {
    test('should transition to editing on first change', () => {
      form.setFieldValue('email', 'test@example.com');
      expect(form.getState().state).toBe('editing');
    });

    test('should update field value', () => {
      form.setFieldValue('email', 'test@example.com');
      expect(form.getState().values.email).toBe('test@example.com');
    });

    test('should mark field as touched', () => {
      form.setFieldValue('email', 'test');
      expect(form.isTouched('email')).toBe(true);
      expect(form.isTouched('password')).toBe(false);
    });

    test('should clear field error on change', () => {
      form.setFieldValue('email', 'invalid');
      form.validateField('email');
      expect(form.getFieldError('email')).toBeTruthy();

      form.setFieldValue('email', 'valid@email.com');
      expect(form.getFieldError('email')).toBeNull();
    });

    test('should set multiple values', () => {
      form.setValues({ email: 'test@example.com', password: 'password123' });
      expect(form.getState().values.email).toBe('test@example.com');
      expect(form.getState().values.password).toBe('password123');
    });
  });

  describe('Validation', () => {
    test('should validate single field', () => {
      form.setFieldValue('email', 'invalid');
      const error = form.validateField('email');
      expect(error).toBe('Invalid email');
    });

    test('should validate all fields', () => {
      form.setFieldValue('email', 'test@example.com');
      form.setFieldValue('password', 'short');

      const isValid = form.validate();

      expect(isValid).toBe(false);
      expect(form.getState().errors.password).toBe('Password must be 8+ characters');
    });

    test('should return true when all valid', () => {
      form.setFieldValue('email', 'test@example.com');
      form.setFieldValue('password', 'password123');

      const isValid = form.validate();

      expect(isValid).toBe(true);
      expect(form.getState().isValid).toBe(true);
    });

    test('should throw when validating in wrong state', () => {
      expect(() => form.validate()).toThrow('Can only validate in editing state');
    });
  });

  describe('Submission', () => {
    test('should submit successfully', async () => {
      const onSubmit = jest.fn().mockResolvedValue({ id: 1 });
      form = new FormStateMachine({
        initialValues: { email: '', password: '' },
        validators: {
          email: (v) => v ? null : 'Required',
          password: (v) => v ? null : 'Required',
        },
        onSubmit,
      });

      form.setFieldValue('email', 'test@example.com');
      form.setFieldValue('password', 'password123');
      form.validate();

      const result = await form.submit();

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ id: 1 });
      expect(form.getState().state).toBe('success');
      expect(form.getState().submitCount).toBe(1);
    });

    test('should handle submission failure', async () => {
      const onSubmit = jest.fn().mockRejectedValue(new Error('Network error'));
      form = new FormStateMachine({
        initialValues: { email: '', password: '' },
        validators: {
          email: (v) => v ? null : 'Required',
          password: (v) => v ? null : 'Required',
        },
        onSubmit,
      });

      form.setFieldValue('email', 'test@example.com');
      form.setFieldValue('password', 'password123');
      form.validate();

      const result = await form.submit();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
      expect(form.getState().state).toBe('error');
    });

    test('should throw when submitting without validation', async () => {
      form.setFieldValue('email', 'test@example.com');

      await expect(form.submit()).rejects.toThrow('Must validate before submitting');
    });

    test('should not submit if validation failed', async () => {
      const onSubmit = jest.fn();
      form = new FormStateMachine({
        initialValues: { email: '' },
        validators: { email: (v) => v ? null : 'Required' },
        onSubmit,
      });

      form.setFieldValue('email', '');
      form.validate(); // Will fail

      const result = await form.submit();

      expect(result.success).toBe(false);
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe('State Transitions', () => {
    test('should prevent invalid transitions', () => {
      expect(() => form.transition('success')).toThrow('Invalid transition');
    });

    test('should allow valid transitions', () => {
      form.transition('editing');
      expect(form.getState().state).toBe('editing');
    });
  });

  describe('Reset', () => {
    test('should reset to initial state', () => {
      form.setFieldValue('email', 'test@example.com');
      form.validateField('email');

      form.reset({ email: '', password: '' });

      expect(form.getState().state).toBe('idle');
      expect(form.getState().values).toEqual({ email: '', password: '' });
      expect(form.getState().errors).toEqual({});
      expect(form.getState().touched).toEqual({});
    });
  });

  describe('Helper Methods', () => {
    test('isDirty should return true after changes', () => {
      expect(form.isDirty()).toBe(false);
      form.setFieldValue('email', 'test');
      expect(form.isDirty()).toBe(true);
    });

    test('isSubmitting should return true during submission', async () => {
      form = new FormStateMachine({
        initialValues: { email: 'test@example.com' },
        validators: { email: () => null },
        onSubmit: () => new Promise(r => setTimeout(r, 100)),
      });

      form.setFieldValue('email', 'test@example.com');
      form.validate();

      const submitPromise = form.submit();
      expect(form.isSubmitting()).toBe(true);

      await submitPromise;
      expect(form.isSubmitting()).toBe(false);
    });

    test('isSuccess should return true after successful submit', async () => {
      form = new FormStateMachine({
        initialValues: { email: '' },
        validators: { email: () => null },
        onSubmit: () => Promise.resolve(),
      });

      form.setFieldValue('email', 'test@example.com');
      form.validate();
      await form.submit();

      expect(form.isSuccess()).toBe(true);
    });
  });
});`,

  testFilename: 'formStateMachine.test.js',
  testFramework: 'jest',
  expectedTestCount: 20,
  testDependencies: {},

  targetFunctions: [
    {
      name: 'setFieldValue',
      startLine: 66,
      endLine: 82,
      sabotageIdeas: [
        'Not transitioning to editing on first change',
        'Not marking field as touched',
        'Not clearing error on change',
        'Allowing changes during submitting state',
      ]
    },
    {
      name: 'validate',
      startLine: 102,
      endLine: 124,
      sabotageIdeas: [
        'Not transitioning back to editing on errors',
        'Not setting isValid correctly',
        'Wrong state check before validation',
      ]
    },
    {
      name: 'submit',
      startLine: 129,
      endLine: 154,
      sabotageIdeas: [
        'Not checking isValid before submitting',
        'Not incrementing submitCount',
        'Wrong transition on error',
        'Not storing form error in context',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the form bug in {{companyName}}'s {{systemType}}",
    descriptionTemplate: "{{companyName}}'s form is allowing invalid submissions or getting stuck in wrong states. Debug the state machine logic.",
    contextTemplate: `You're a frontend engineer at {{companyName}}, a {{industry}} company.

Your {{systemType}} has a complex form that's misbehaving:
- Users can submit before validation
- The form gets stuck in "submitting" state
- Errors aren't being cleared properly

The form uses a state machine pattern for managing its lifecycle. Find and fix the bug in the transition or validation logic.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['FormFlow', 'InputPro', 'ValidateHQ', 'DataEntry', 'SubmitMaster']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['checkout flow', 'user registration', 'settings page', 'application form', 'survey builder']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['e-commerce', 'SaaS', 'healthcare', 'fintech', 'education']
      }
    ]
  },

  skills: ['JavaScript', 'State Machines', 'Form Validation', 'State Management', 'Design Patterns'],
  industries: ['Technology', 'E-commerce', 'SaaS', 'Fintech'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
