import { CheckCircle2 } from "lucide-react";

const FormSuccess = ({ message }: { message?: string }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      className="my-2 flex items-center gap-2 rounded-lg border border-success bg-success/10 p-3 text-sm font-medium text-foreground"
    >
      <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-success" />
      <p>{message}</p>
    </div>
  );
};

export default FormSuccess;
