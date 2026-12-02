import sideLogo from "../assets/wilqlogoside.png";

export default function Brand({ dark = false }: { dark?: boolean }) {
    return (
        <div className={`brand ${dark ? "brand-dark" : ""}`}>
            <img className="brand-mark" src={sideLogo} alt="WILQ" />
            <div>
                <strong>WILQ</strong>
                <small>Innovation Lab</small>
            </div>
        </div>
    );
}
