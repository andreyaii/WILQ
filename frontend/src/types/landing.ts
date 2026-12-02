import type { RoleName } from "./account";

export type LandingProps = {
    onLogin: (role: RoleName) => void;
};
