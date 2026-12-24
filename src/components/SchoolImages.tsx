import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';

import schoolEmblemImg from '../assets/images/school_emblem_kanu_1798105853276.jpg';
import schoolCampusImg from '../assets/images/school_campus_banner_1798105854992.jpg';

export const SCHOOL_EMBLEM_SRC = schoolEmblemImg;
export const SCHOOL_CAMPUS_SRC = schoolCampusImg;

export const SchoolEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-full bg-[#162D50] text-[#E5C97B] flex items-center justify-center shrink-0`}
        aria-label="ตราโรงเรียนขาณุวิทยา"
      >
        <GraduationCap className="w-1/2 h-1/2" />
      </div>
    );
  }

  return (
    <img
      src={SCHOOL_EMBLEM_SRC}
      alt="ตราโรงเรียนขาณุวิทยา"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain rounded-full bg-white shrink-0`}
    />
  );
};

export const CampusBanner: React.FC<{ className?: string }> = ({ className = 'h-48 sm:h-60' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} w-full rounded-xl bg-gradient-to-br from-[#162D50] via-[#1E3B66] to-[#0F213D]`}
      />
    );
  }

  return (
    <img
      src={SCHOOL_CAMPUS_SRC}
      alt="บรรยากาศอาคารเรียนโรงเรียนขาณุวิทยา"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} w-full object-cover object-center`}
    />
  );
};
