
/*
 * MMU CMS LOADER - VERSION 2
 * Đọc dữ liệu từ Decap CMS trên GitHub.
 * Giữ cấu trúc dữ liệu cũ của website MMU.
 * Không chỉnh sửa HTML, CSS hoặc giao diện.
 */

(function () {
  "use strict";

  const REPOSITORY = "phuongdoanthithu28-crypto/ms-market-uptrend";
  const BRANCH = "main";

  const FOLDERS = {
    news: "content/news",
    events: "content/events",
    training: "content/training",
    partners: "content/partners"
  };

  // Tải thư viện YAML.
  function loadYamlLibrary() {
    if (window.jsyaml) {
      return Promise.resolve(window.jsyaml);
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src =
        "https://cdn.jsdelivr.net/npm/js-yaml@4.1.0/dist/js-yaml.min.js";

      script.onload = () => {
        if (window.jsyaml) {
          resolve(window.jsyaml);
        } else {
          reject(new Error("Không tải được thư viện YAML."));
        }
      };

      script.onerror = () => {
        reject(new Error("Lỗi tải thư viện YAML."));
      };

      document.head.appendChild(script);
    });
  }

  // Đọc dữ liệu từ một thư mục CMS.
  async function readFolder(folder, yaml) {
    const api =
      `https://api.github.com/repos/${REPOSITORY}/contents/` +
      `${folder}?ref=${BRANCH}`;

    const response = await fetch(api, {
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json"
      }
    });

    if (!response.ok) {
      throw new Error(
        `Không đọc được ${folder}: HTTP ${response.status}`
      );
    }

    const files = await response.json();

    if (!Array.isArray(files)) {
      throw new Error(`Dữ liệu thư mục ${folder} không hợp lệ.`);
    }

    const yamlFiles = files.filter(file =>
      file.type === "file" &&
      /\.(yml|yaml)$/i.test(file.name)
    );

    const entries = await Promise.all(
      yamlFiles.map(async file => {
        const result = await fetch(file.download_url, {
          cache: "no-store"
        });

        if (!result.ok) {
          throw new Error(`Không đọc được ${file.name}`);
        }

        const source = await result.text();
        const data = yaml.load(source);

        if (!data || typeof data !== "object" ||
            Array.isArray(data)) {
          return null;
        }

        return data;
      })
    );

    return entries.filter(Boolean);
  }

  // Chuyển đổi hình ảnh.
  function convertMedia(media) {
    if (!Array.isArray(media)) return [];

    return media
      .map(item => {
        if (!item) return null;

        // Giữ nguyên nếu dữ liệu đã ở dạng mảng cũ.
        if (Array.isArray(item)) {
          return item;
        }

        // Ưu tiên ảnh mới, nếu không có thì dùng mã ảnh cũ.
        const source = item.src || item.key;

        if (!source) return null;

        return [
          source,
          item.caption || "",
          item.class || ""
        ];
      })
      .filter(Boolean);
  }

  // Chuyển tin tức.
  function convertNews(item) {
    return {
      k: Number(item.k) || 0,
      w: item.w || "",
      tg: item.tg || "",
      t: item.t || "",
      x: item.x || "",
      ps: Array.isArray(item.ps) ? item.ps : [],
      ul: Array.isArray(item.ul) ? item.ul : [],
      m: convertMedia(item.m),
      tall: item.tall ? 1 : 0,
      pr: item.pr ? 1 : 0
    };
  }

  // Chuyển sự kiện.
  function convertEvent(item) {
    return {
      k: Number(item.k) || 0,
      w: item.w || "",
      tg: item.tg || "Sự kiện",
      t: item.t || "",
      x: item.x || "",
      v: item.v ? 1 : 0,
      m: convertMedia(item.m)
    };
  }

  // Chuyển đào tạo và workshop.
  function convertTraining(item) {
    return {
      k: Number(item.k) || 0,
      w: item.w || "",
      tg: item.tg || "Đào tạo",
      t: item.t || "",
      ps: Array.isArray(item.ps) ? item.ps : [],
      ul: Array.isArray(item.ul) ? item.ul : [],
      m: convertMedia(item.m),
      tall: item.tall ? 1 : 0,
      pr: item.pr ? 1 : 0
    };
  }

  // Chuyển đối tác.
  function convertPartner(item) {
    return {
      t: item.t || "",
      h: item.h || "",
      ps: Array.isArray(item.ps) ? item.ps : [],
      m: convertMedia(item.m)
    };
  }

  // Tải toàn bộ dữ liệu.
  async function loadAll() {
    const yaml = await loadYamlLibrary();

    const [news, events, training, partners] =
      await Promise.all([
        readFolder(FOLDERS.news, yaml),
        readFolder(FOLDERS.events, yaml),
        readFolder(FOLDERS.training, yaml),
        readFolder(FOLDERS.partners, yaml)
      ]);

    const workshopEntries = training.filter(
      item => item.tg === "Workshop"
    );

    const trainingEntries = training.filter(
      item => item.tg !== "Workshop"
    );

    return {
      ACT: news.map(convertNews),
      EVT: events.map(convertEvent),
      WS: workshopEntries.map(convertTraining),
      TR: trainingEntries.map(convertTraining),
      PARTNERS: partners.map(convertPartner)
    };
  }

  // Công bố dữ liệu cho website sử dụng.
  window.MMUCMSReady = loadAll()
    .then(data => {
      window.MMUCMSData = data;

      console.info("MMU CMS: Tải dữ liệu thành công.", {
        news: data.ACT.length,
        events: data.EVT.length,
        workshops: data.WS.length,
        training: data.TR.length,
        partners: data.PARTNERS.length
      });

      return data;
    })
    .catch(error => {
      console.error("MMU CMS Loader:", error);

      window.MMUCMSData = null;

      return null;
    });

})();
