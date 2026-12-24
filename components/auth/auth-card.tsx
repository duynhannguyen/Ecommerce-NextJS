import { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Socials from "./socials";
import BackButton from "./back-button";

type CardWrapperProps = {
  children: ReactNode;
  cardTitle: string;
  BackButtonHref: string;
  BackButtonLabel: string;
  showSocials: boolean;
  callbackUrl?: string;
};

const AuthCard = ({
  children,
  cardTitle,
  BackButtonHref,
  BackButtonLabel,
  showSocials,
  callbackUrl,
}: CardWrapperProps) => {
  return (
    <Card className="mx-auto my-8 w-full max-w-md overflow-hidden">
      <CardHeader className="bg-tile-sky text-ink">
        <CardTitle as="h1">{cardTitle}</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">{children}</CardContent>
      {showSocials && (
        <CardFooter>
          <Socials callbackUrl={callbackUrl} />
        </CardFooter>
      )}
      <CardFooter>
        <BackButton label={BackButtonLabel} href={BackButtonHref} />
      </CardFooter>
    </Card>
  );
};

export default AuthCard;
