import { useNavigation } from "@/shared/store/navigation.store";
import type { Route } from "@/shared/types/navigation.types";

/**
 * The function that shows another screen, for hooks and views that move the player around. Stable
 * across renders, so it is safe in effect and callback dependencies.
 *
 * @example
 * const navigate = useNavigate();
 * navigate({ name: "history" });
 */
export function useNavigate(): (route: Route) => void {
  return useNavigation((state) => state.navigate);
}
