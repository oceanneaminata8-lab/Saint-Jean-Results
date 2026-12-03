// Strong password suggestion from the platform's secure random generator.
import { getRandomBytes } from "expo-crypto";
import { suggestPassword } from "../../domain/password";

export const suggestStrongPassword = () => suggestPassword((n) => getRandomBytes(n));
