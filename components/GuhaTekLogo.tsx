'use client';

interface BrandLogoProps {
    collapsed?: boolean;
}

export default function GuhaTekLogo({ collapsed = false }: BrandLogoProps) {
    const size = collapsed ? 50 : 140;

    return (
        <div style={{
            width: size,
            height: collapsed ? size : 'auto',
            aspectRatio: collapsed ? '1/1' : 'auto',
            background: 'white',
            padding: collapsed ? '6px' : '12px',
            borderRadius: collapsed ? '10px' : '16px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15), 0 8px 24px rgba(0,0,0,0.1)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: collapsed ? 0 : '4px',
            transition: 'all 250ms',
        }}>
            <img
                src="/logo.png"
                alt="GuhaTek Logo"
                style={{
                    width: collapsed ? '100%' : '100%',
                    height: 'auto',
                    objectFit: 'contain',
                }}
            />
        </div>
    );
}
