import { AuthProvider } from "./context/AuthContext";
import Routing from "./routing/Routing";

export default function App() {
    return (
        <AuthProvider>
            <Routing />
        </AuthProvider>
    );
}
