import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import Ionicons from '@expo/vector-icons/Ionicons';
import { cssInterop } from 'nativewind';
import * as React from 'react';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];
type IconProps = Omit<React.ComponentProps<typeof Ionicons>, 'name'> & { name: IconName; className?: string };

cssInterop(Ionicons, { className: { target: 'style', nativeStyleToProp: { color: 'color' } } });

/** Ionicons with NativeWind `className` (text color). lucide is not used in this project. */
export function Icon({ className, size = 18, ...props }: IconProps) {
  const textClass = React.useContext(TextClassContext);
  return <Ionicons className={cn('text-foreground', textClass, className)} size={size} {...props} />;
}
