import React, {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import type { LucideIcon } from "lucide-react";
import "./Input.css";

export type InputVariant =
  | "default"
  | "dashboard"
  | "hero"
  | "light"
  | "dark"
  | "payment";

export interface InputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "value" | "size"
  > {
  label?: string;
  value?: string | number;
  onChange?: (value: string) => void;
  onChangeEvent?: React.ChangeEventHandler<
    HTMLInputElement | HTMLTextAreaElement
  >;
  icon?: LucideIcon | ReactNode;
  variant?: InputVariant;
  containerClassName?: string;
  isTextarea?: boolean;
  rows?: number;
  countryCode?: string;
  inputRef?: React.Ref<HTMLInputElement | HTMLTextAreaElement>;
  onClickPicker?: () => void;
  onKeyDown?: React.KeyboardEventHandler<
    HTMLInputElement | HTMLTextAreaElement
  >;
  rightElement?: ReactNode;
}

export const Input = forwardRef<
  HTMLInputElement | HTMLTextAreaElement,
  InputProps
>(
  (
    {
      label = "",
      value = "",
      onChange,
      onChangeEvent,
      icon: IconProp,
      variant = "default",
      type = "text",
      required,
      min,
      max,
      step,
      autoFocus,
      readOnly,
      disabled,
      className = "",
      containerClassName = "",
      isTextarea = false,
      rows = 3,
      countryCode,
      onClickPicker,
      onKeyDown,
      placeholder = "",
      id,
      rightElement,
      ...rest
    },
    ref
  ) => {
    const stringValue = value !== undefined && value !== null ? String(value) : "";
    const isAlwaysFloating = type === "date" || type === "time";
    const hasContent = stringValue.trim().length > 0 || isAlwaysFloating;

    const handleChange = (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      if (onChange) onChange(e.target.value);
      if (onChangeEvent) onChangeEvent(e);
    };

    const renderIcon = () => {
      if (!IconProp) return null;
      if (React.isValidElement(IconProp)) {
        return IconProp;
      }
      const IconComponent = IconProp as React.ComponentType<{ size?: number }>;
      return <IconComponent size={15} />;
    };

    const variantClass = `effect-21-${variant}`;

    return (
      <div
        className={`effect-21-wrap input-effect-wrap ${variantClass} ${
          isTextarea ? "is-textarea textarea-effect-wrap" : ""
        } ${containerClassName}`.trim()}
        onClick={onClickPicker}
      >
        {IconProp && <div className="effect-21-icon">{renderIcon()}</div>}

        <div className="effect-21-box input-effect">
          {isTextarea ? (
            <textarea
              ref={ref as React.Ref<HTMLTextAreaElement>}
              id={id}
              rows={rows}
              className={`effect-21 effect-21-textarea ${
                !IconProp ? "effect-21-no-icon" : ""
              } ${hasContent ? "has-content" : ""} ${className}`.trim()}
              value={stringValue}
              onChange={handleChange}
              placeholder={placeholder}
              required={required}
              autoFocus={autoFocus}
              readOnly={readOnly}
              disabled={disabled}
              onKeyDown={onKeyDown as unknown as React.KeyboardEventHandler<HTMLTextAreaElement>}
              aria-label={label}
              {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
            />
          ) : (
            <input
              ref={ref as React.Ref<HTMLInputElement>}
              id={id}
              type={type}
              className={`effect-21 ${
                countryCode ? "has-country-tag" : ""
              } ${!IconProp ? "effect-21-no-icon" : ""} ${
                hasContent ? "has-content" : ""
              } ${className}`.trim()}
              value={stringValue}
              onChange={handleChange}
              placeholder={placeholder}
              required={required}
              autoFocus={autoFocus}
              readOnly={readOnly}
              disabled={disabled}
              min={min}
              max={max}
              step={step}
              onKeyDown={onKeyDown as unknown as React.KeyboardEventHandler<HTMLInputElement>}
              aria-label={label || (rest as { "aria-label"?: string })["aria-label"] || placeholder}
              {...(rest as InputHTMLAttributes<HTMLInputElement>)}
            />
          )}

          {label ? (
            <label htmlFor={id}>
              {label}
              {required && " *"}
            </label>
          ) : null}

          {countryCode && (
            <span className="phone-country-pill" aria-hidden="true">
              {countryCode}
            </span>
          )}

          {rightElement && (
            <div className="effect-21-right-element">{rightElement}</div>
          )}

          <span className="focus-border" aria-hidden="true">
            <i />
          </span>
        </div>
      </div>
    );
  }
);

Input.displayName = "Input";

export default Input;
