import ConfigForm from "./components/ConfigForm";
import styles from "./index.module.less";

function Setting() {
  return (
    <div className={styles.settingPage}>
      <header className={styles.titleBar}>
        <span className={styles.titleText}>偏好设置</span>
      </header>
      <div className={styles.contentScroll}>
        <div className={styles.contentInner}>
          <ConfigForm />
        </div>
      </div>
    </div>
  );
}

export default Setting;
