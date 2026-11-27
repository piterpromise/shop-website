import React, { useState, useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";
import "./QuantityStepper.css";

export interface QuantityStepperProps {
  value: number;
  onChange?: (value: number) => void;
  onIncrement?: () => void;
  onDecrement?: () => void;
  min?: number;
  max?: number;
  className?: string;
  size?: "sm" | "md";
  disabled?: boolean;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  value,
  onChange,
  onIncrement,
  onDecrement,
  min = 1,
  max = 99,
  className = "",
  size = "md",
  disabled = false,
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [isRolling, setIsRolling] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      setDisplayValue(value);
      return;
    }

    if (value !== displayValue) {
      const dir = value > displayValue ? "up" : "down";
      setPrevValue(displayValue);
      setDisplayValue(value);
      setDirection(dir);
      setIsRolling(true);
      setAnimKey((prev) => prev + 1);

      const timer = setTimeout(() => {
        setIsRolling(false);
        setPrevValue(null);
      }, 340);

      return () => clearTimeout(timer);
    }
  }, [value, displayValue]);

  const handleMinus = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || value <= min) return;
    if (onDecrement) {
      onDecrement();
    } else if (onChange) {
      onChange(Math.max(min, value - 1));
    }
  };

  const handlePlus = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || value >= max) return;
    if (onIncrement) {
      onIncrement();
    } else if (onChange) {
      onChange(Math.min(max, value + 1));
    }
  };

  const isMin = value <= min;
  const isMax = value >= max;

  return (
    <div
      className={`couture-qty-stepper cart-model-qty-stepper size-${size} ${
        disabled ? "is-disabled" : ""
      } ${className}`}
      role="group"
      aria-label="Sélecteur de quantité"
    >
      <button
        type="button"
        className="qty-btn qty-btn-minus"
        onClick={handleMinus}
        disabled={disabled || isMin}
        aria-label="Diminuer la quantité"
      >
        <Minus size={size === "sm" ? 11 : 13} strokeWidth={2.4} />
      </button>

      <div
        className="qty-roller-viewport"
        aria-live="polite"
        aria-atomic="true"
      >
        {isRolling && prevValue !== null ? (
          <div
            key={`roll-${animKey}`}
            className={`qty-roller-cylinder dir-${direction}`}
          >
            <span className="qty-cylinder-digit digit-out">{prevValue}</span>
            <span className="qty-cylinder-digit digit-in">{displayValue}</span>
          </div>
        ) : (
          <div className="qty-roller-cylinder dir-idle">
            <span className="qty-cylinder-digit digit-idle">{displayValue}</span>
          </div>
        )}
      </div>

      <button
        type="button"
        className="qty-btn qty-btn-plus"
        onClick={handlePlus}
        disabled={disabled || isMax}
        aria-label="Augmenter la quantité"
      >
        <Plus size={size === "sm" ? 11 : 13} strokeWidth={2.4} />
      </button>
    </div>
  );
};

export default QuantityStepper;
