import { Bone, Loading, SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
import styles from './TodayScreen.module.css';

/** Loading state in the final layout (D-157): bones at the size of the values, headings shown at once. */
export function TodaySkeleton() {
  return (
    <Loading className={styles['screen']}>
      <div className={styles['intro']}>
        <Bone width="58%" height={34} />
        <span className={styles['boneLine']}>
          <Bone width="86%" height={15} />
        </span>
      </div>
      <div className={styles['chips']}>
        <Bone width={96} height={36} radius="pill" />
        <Bone width={168} height={36} radius="pill" />
      </div>
      <div className={styles['card']}>
        {['34%', '28%', '46%'].map((label) => (
          <span key={label} className={styles['boneBar']}>
            <span className={styles['boneHead']}>
              <Bone width={label} height={15} />
              <Bone width="22%" height={15} />
            </span>
            <Bone height={12} radius="pill" />
          </span>
        ))}
        <span className={styles['boneSmall']}>
          <Bone height={6} radius="pill" />
          <Bone height={6} radius="pill" />
        </span>
      </div>
      <section className={styles['section']}>
        <h2 className={styles['sectionTitle']}>Einträge</h2>
        <SkeletonRows count={3} />
      </section>
      <div className={styles['actionBar']}>
        <Bone width={140} height={52} />
        <Bone height={52} />
      </div>
    </Loading>
  );
}
