import Routing from "./routing/Routing";
import { AuthProvider } from "./context/AuthContext";

export default function App() {
    return (
        <AuthProvider>
            <Routing />
        </AuthProvider>
    );
}
