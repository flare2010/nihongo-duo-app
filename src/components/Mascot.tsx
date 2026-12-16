import React from 'react';

interface MascotProps {
  size?: number;
  mood?: 'happy' | 'cheer';
}

// 早期多邻国风格的扁平化卡通小鸟伴学图标（纯本地 SVG，零外部依赖）
export const Mascot: React.FC<MascotProps> = ({ size = 84, mood = 'happy' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="学习小助手"
    >
      {/* 身体轮廓 */}
      <ellipse cx="60" cy="68" rx="42" ry="40" fill="#58CC02" />
      <ellipse cx="60" cy="72" rx="34" ry="30" fill="#68DA12" />
      {/* 头顶小羽冠 */}
      <path d="M52 29C48 16 60 12 62 24C66 14 77 18 70 30Z" fill="#58CC02" />
      {/* 左右翅膀 */}
      <ellipse
        cx="20"
        cy={mood === 'cheer' ? 58 : 72}
        rx="11"
        ry="18"
        transform={mood === 'cheer' ? 'rotate(-35 20 58)' : 'rotate(12 20 72)'}
        fill="#46A302"
      />
      <ellipse
        cx="100"
        cy={mood === 'cheer' ? 58 : 72}
        rx="11"
        ry="18"
        transform={mood === 'cheer' ? 'rotate(35 100 58)' : 'rotate(-12 100 72)'}
        fill="#46A302"
      />
      {/* 肚皮 */}
      <ellipse cx="60" cy="86" rx="22" ry="16" fill="#D7FFB8" />
      {/* 大眼睛 */}
      <circle cx="44" cy="56" r="14" fill="#FFFFFF" />
      <circle cx="76" cy="56" r="14" fill="#FFFFFF" />
      <circle cx="46" cy="56" r="7" fill="#2B2B2B" />
      <circle cx="74" cy="56" r="7" fill="#2B2B2B" />
      <circle cx="48" cy="53" r="2.5" fill="#FFFFFF" />
      <circle cx="76" cy="53" r="2.5" fill="#FFFFFF" />
      {/* 嘴巴 */}
      <path d="M53 66L67 66L60 76Z" fill="#FFC800" stroke="#E5A900" strokeWidth="2" strokeLinejoin="round" />
      {/* 腮红 */}
      <ellipse cx="30" cy="68" rx="5" ry="3" fill="#FF9600" opacity="0.45" />
      <ellipse cx="90" cy="68" rx="5" ry="3" fill="#FF9600" opacity="0.45" />
      {/* 小脚丫 */}
      <ellipse cx="47" cy="107" rx="9" ry="4.5" fill="#FF9600" />
      <ellipse cx="73" cy="107" rx="9" ry="4.5" fill="#FF9600" />
    </svg>
  );
};
