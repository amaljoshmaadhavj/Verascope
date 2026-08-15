import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  children: React.ReactNode;
}

export function Button({ variant = "primary", className = "", children, ...props }: ButtonProps) {
  const baseStyles = "px-6 py-3 font-medium rounded-lg transition-all active:scale-[0.98] hover:scale-[1.02] flex items-center justify-center shadow-sm hover:shadow";
  
  const variants = {
    primary: "bg-accent hover:bg-accent-hover text-white",
    secondary: "bg-secondary-button hover:bg-gray-200 text-accent",
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
