import { AlertCircle } from "lucide-react";

const FormError = ({ message }: { message?: string }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="my-2 flex items-center gap-2 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm font-medium text-foreground"
    >
      <AlertCircle
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-destructive"
      />
      <p>{message}</p>
    </div>
  );
};

export default FormError;
