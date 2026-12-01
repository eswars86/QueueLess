function FormInput({
  id,
  label,
  type = "text",
  value,
  onChange,
  autoComplete,
  placeholder,
  required = true,
  minLength,
  maxLength,
  inputMode,
  trailing,
}) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className={trailing ? "input-wrap has-trailing" : "input-wrap"}>
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          inputMode={inputMode}
        />
        {trailing}
      </div>
    </div>
  );
}

export default FormInput;
