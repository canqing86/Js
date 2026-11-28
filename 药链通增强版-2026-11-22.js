// ==UserScript==
// @name         药链通增强版
// @namespace    http://tampermonkey.net/
// @version      2026-11-22
// @description  药链通网站增强工具，支持订单号、选中文本、剪辑版文本、生成二维码/条码，工具栏隐藏、收缩，
// @author       Wei
// @match        *://ylt.cdhywl.cn/*
// @match        https://ylt.cdhywl.cn/pt/
// @icon         https://www.google.com/s2/favicons?sz=64&domain=ylt.cdhywl.cn
// @run-at       document-end
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        GM_download
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      gitee.com
// @connect      giteeusercontent.com
// @require      https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js
// @require      https://cdn.bootcdn.net/ajax/libs/jsbarcode/3.11.5/JsBarcode.all.min.js
// @updateURL    https://gitee.com/canqing86/tampermon/raw/master/ylt.user.js
// @downloadURL  https://gitee.com/canqing86/tampermon/raw/master/ylt.user.js
// ==/UserScript==

(function() {
    'use strict';

    /*备用引用
    // @require      https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js
    // @require      https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js
    */

    let autoHideTimer = null;// 全局变量 - 自动隐藏工具栏
    let recordedOrderCodes = [];   // 累计记录的订单号（刷新页面清空）

    // ============= 工具栏可配置参数 =============
    const TOOLBAR_CONFIG = {
        top: '1px',                     // 工具栏距离顶部的距离
        left: '50%',                    // 工具栏水平居中
        bgColor: 'rgba(245, 247, 250, 0.9)', // 工具栏背景颜色（带透明度）
        zIndex: 9998,                   // 工具栏层级
        padding: '8px 8px',            // 工具栏内边距
        gap: '40px'                     // 按钮间距（增大间距）
    };

    // ============= 条码可配置参数 =============
    const BARCODE_CONFIG = {
        format: "CODE128",              // 条码格式
        lineColor: "#000000",           // 条码颜色
        width: 2,                       // 条码线条宽度
        height: 80,                     // 条码高度（增大高度）
        displayValue: true,             // 是否显示文本
        fontSize: 16,                   // 文本字号
        margin: 30                      // 条码边距（增大边距）
    };



    // ============= 专线企业配置参数 =============

    const API_CONFIG = {
        //城配
        rematchDistribution: {
            url: 'https://ylt.cdhywl.cn/center.web/order/rematchDistribution',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'orderCode=${orderCode}'
        },
        //改力展 cid=def60da5927244a8839d0a4ed170c2eb 代表力展
        detailChangeOrderLineMatchZT: {
            url: 'https://ylt.cdhywl.cn/center.web/order/detailChangeOrderLineMatch',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'cid=def60da5927244a8839d0a4ed170c2eb&ordercode=${orderCode}'
        },
        //改安能
        detailChangeOrderLineMatchAN: {
            url: 'https://ylt.cdhywl.cn/center.web/order/detailChangeOrderLineMatch',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'cid=058f1578dc3f4ca0a2b5e4f8385069c8&ordercode=${orderCode}'
        },
        //改药易达
        detailChangeOrderLineMatchYLD: {
            url: 'https://ylt.cdhywl.cn/center.web/order/detailChangeOrderLineMatch',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'cid=d432780fc5a849af93571e5063c1c2af&ordercode=${orderCode}'
        },
        //改药易达
        detailChangeOrderLineMatchJZT: {
            url: 'https://ylt.cdhywl.cn/center.web/order/detailChangeOrderLineMatch',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'cid=2208d89cbfb842edb4796cba7d3bc4be&ordercode=${orderCode}'
        },
        //过审
        verify: {
            url: 'https://ylt.cdhywl.cn/center.web/order/verify',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'uid=845138ac42174208870428210a4967e8&ordercode=${orderCode}&verifyStatus=1&verifyDescription=&costMainLine=&test=false'
        },
        //订单详情
        orderInfo: {
            url: 'https://ylt.cdhywl.cn/center.web/order/info',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'sourceid=chengduhuayao&ordercode=${orderCode}'
        },
        //重新匹配
        rematchLine: {
            url: 'https://ylt.cdhywl.cn/center.web/order/rematchLine',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'orderCode=${orderCode}'
        },
        //搜索通讯录收货人
        SearchInfo: {
            url: 'https://ylt.cdhywl.cn/center.web/contacts/searchList',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: '_size=50&_offset=0&sourceid=chengduhuayao&companyName=${companyName}&name=${name}&mobile=${mobile}&phone=${phone}&address=${address}'
        },
        //揽货前检查运输状态，响应的date为空则不能分拨操作 POST：uid=845138ac42174208870428210a4967e8&orderCode=26051100601
        scanOrderByCode: {
            url: 'https://ylt.cdhywl.cn/center.web//orderCenterProces/scanOrderByCode',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'uid=845138ac42174208870428210a4967e8&orderCode=${orderCode}'
        },

        //（暂未使用）：入仓揽货 POST：uid=845138ac42174208870428210a4967e8&time=2026-05-11%2018%3A59%3A59&orderCodes=26051100604%2C26051100601%2C26051100600&desc=&pics=
        distributionBathScanOrder: {
            url: 'https://ylt.cdhywl.cn/center.web//orderCenterProces/distributionBathScanOrder',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'uid=845138ac42174208870428210a4967e8&time=${time}&orderCodes=${orderCodes}&desc=&pics='
        },
        //（暂未使用）：入仓保存记录 {"sourceid":"chengduhuayao","addFlag":0,"operateType":1,"orderCodes":"26051100599,26051100598,26051100597","dispatchId":"","totalBox":5,"operateRemark":""}
        saveRecord: {
            url: 'https://ylt.cdhywl.cn/center.web//storehouse/saveRecord',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: '{"sourceid":"chengduhuayao","addFlag":0,"operateType":1,"orderCodes":"${orderCodes}","dispatchId":"","totalBox":${totalBox},"operateRemark":""}'
        },

        //（暂未使用）：二次回仓，派车单号：PCD25102800251，订单：25102800211,25102800209,25102800208  默认节点sendBackWarehouseFlag=1
        TwoBlack: {
            url: 'https://ylt.cdhywl.cn/center.web/dispatch/cancelOrderDispatch',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'dispatchId=PCD25102800251&orderCodes=25102800211%2C25102800209%2C25102800208&sendBackWarehouseFlag=1}'
        },

        //删除下单界面选中的联系人&给下单界面增加删除按钮
        deleteContact: {
            url: 'https://ylt.cdhywl.cn/center.web/contacts/delete',
            method: 'POST',
            contentType: 'application/x-www-form-urlencoded;charset=UTF-8',
            bodyTemplate: 'id=${id}'
        }



    };

    // ====================================

    GM_addStyle(`
    /* 工具栏容器 */
    #ylt-helper-container {
        position: fixed;
        top: ${TOOLBAR_CONFIG.top};
        left: ${TOOLBAR_CONFIG.left};
        transform: translateX(-50%);
        background: ${TOOLBAR_CONFIG.bgColor};
        padding: ${TOOLBAR_CONFIG.padding};
        z-index: ${TOOLBAR_CONFIG.zIndex};
        display: flex;
        gap: ${TOOLBAR_CONFIG.gap};
        flex-wrap: wrap;
        border-radius: 4px;
        box-shadow: 0 2px 5px rgba(0,0,0,0.1);
        display: none; /* 初始隐藏 */
        height: ${isMobileDevice() ? '55px' : 'auto'}; /* 高度设置 手机/PC */
    }
    #ylt-helper-container.active {
        display: flex; /* 激活后显示 */
    }
     /* 主菜单按钮样式 */
    #ylt-helper-container button {
        padding: 5px 10px;
        background: #409eff;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        white-space: nowrap;
    }
    #ylt-helper-container button:hover {
        background: #66b1ff;
    }
    .ylt-helper-dropdown {
        position: relative;
        display: inline-block;
    }

    /* 下拉菜单样式 */
    .ylt-helper-dropdown-content {
        display: none;
        position: absolute;
        background-color: #f9f9f9;
        min-width: 120px;
        box-shadow: 0px 8px 16px 0px rgba(0,0,0,0.2);
        z-index: 1;
        border-radius: 4px;
        padding: 8px 0;
    }
    .ylt-helper-dropdown-content button {
        color: black;
        padding: 8px 16px;
        text-decoration: none;
        display: block;
        width: 100%;
        text-align: left;
        background: none;
        border: none;
        border-radius: 0;
        margin: 4px 0;
        line-height: 1.6;
    }
    .ylt-helper-dropdown-content button:hover {
        background-color: #f1f1f1;
        color: #409eff;
    }

    /* 条形码/二维码显示区域 */
    #barcode-display {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: white;
        padding: 20px;
        border-radius: 8px;
        box-shadow: 0 0 20px rgba(0,0,0,0.3);
        z-index: 9999;
        text-align: center;
        min-width: 300px;
        max-width: 90%;
        max-height: 90vh;
        overflow: auto;
    }
    #barcode-container, #qrcode-container {
        margin: 15px auto;
        width: 100%;
    }
    #barcode-container svg {
        width: 100%;
        max-width: 400px;
        height: auto;
        display: block;
        margin: 0 auto;
    }
    #qrcode-container canvas {
        max-width: 100%;
        height: auto;
        display: block;
        margin: 0 auto;
    }

    /* 自定义弹窗容器 */
    #ylt-custom-alert {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 80%;
        max-width: 800px;
        max-height: 80vh;
        background: white;
        border-radius: 8px;
        box-shadow: 0 0 20px rgba(0,0,0,0.3);
        z-index: 99999;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }
    /* 固定标题栏 */
    .ylt-alert-header {
        padding: 12px 20px;
        background: #409eff;
        color: white;
        font-weight: bold;
        display: flex;
        justify-content: space-between;
        align-items: center;
        position: relative;
        z-index: 2;
    }
    /* 自定义弹窗 可滚动内容区 */
    .ylt-alert-content {
        white-space: pre-wrap;
        font-family: monospace;
        line-height: 1.6;
        padding: 20px;
        padding-left: 15px;
        overflow-y: auto;
        max-height: calc(80vh - 56px);
    }

    /* 符号颜色强化 */
    .ylt-alert-content span[style*="color"] {
        margin-right: 8px;
    }

    /* 关闭按钮 */
    .ylt-alert-close {
        background: none;
        border: none;
        color: white;
        font-size: 24px;
        cursor: pointer;
        padding: 0 10px;
    }


    /* 移动端优化 */
    @media (hover: none) {
    #ylt-helper-container {
        height: auto !important;          /* 由内容撑开 */
        align-items: center !important;   /* 垂直居中 */
        padding: 4px 8px !important;      /* 减小上下内边距，降低高度 */
        gap: 6px !important;              /* 缩小按钮间距 */
    }
    #ylt-helper-container button {
        padding: 6px 10px !important;
        font-size: 14px !important;
        margin: 2px 0 !important;
    }
    .ylt-helper-dropdown-content {
        min-width: 150px !important;
    }
    .ylt-helper-dropdown-content button {
        padding: 10px 16px !important;
        font-size: 14px !important;
    }
}
`);



    // 在脚本开头添加设备检测函数
    function isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }


    // 在脚本初始化部分添加打印页面检测
    if (window.location.href.includes('/print/tag')) {
        // 如果是打印页面，则不创建工具栏
        return;
    }
    // 全局缓存行政区划数据
    let areaDataCache = null;
    let areaDataLoadAttempted = false; // 防止重复尝试加载失败

    // 初始化变量
    let currentBarcodeIndex = 0;
    let barcodeDisplay = null;
    let barcodeData = [];
    //let displayMode = 'both'; // 默认显示两者
    let displayMode = 'barcode'; // 默认显示条码

    // 创建激活按钮（位置可在此处调整）
    function createActivationButton() {
        const isMobile = isMobileDevice();
        const btn = document.createElement('div');
        btn.id = 'ylt-activation-btn';
        btn.title = '点击显示/隐藏工具栏';

        // 激活按钮样式
        btn.style.position = 'fixed';
        btn.style.top = '10px';
        btn.style.right = isMobile ? '30px' : '18%';
        btn.style.width = isMobile ? '80px' : '30px'; //移动端80px  PC端30px
        btn.style.height = isMobile ? '80px' : '30px';
        btn.style.backgroundColor = '#f0f0f0';
        btn.style.border = '1px solid #ddd';
        btn.style.borderRadius = '50%';
        btn.style.cursor = 'pointer';
        btn.style.zIndex = '9997';
        btn.style.opacity = isMobile ? '0.8' : '0.2';
        btn.style.transition = 'opacity 0.3s';
        btn.style.display = 'flex';
        btn.style.justifyContent = 'center';
        btn.style.alignItems = 'center';
        btn.style.fontWeight = 'bold';
        btn.style.fontSize = isMobile ? '18px' : '14px';
        btn.textContent = '⚙️';

        // 点击事件 显示或者隐藏工具栏，自动隐藏工具栏
        btn.onclick = () => {
            const container = document.getElementById('ylt-helper-container');

            // 清除现有定时器
            if (autoHideTimer) {
                clearTimeout(autoHideTimer);
                autoHideTimer = null;
            }

            if (container.classList.contains('active')) {
                // 隐藏工具栏
                container.classList.remove('active');
            } else {
                // 显示工具栏
                container.classList.add('active');

                // 只在电脑端设置自动隐藏
                if (!isMobileDevice()) {
                    // 设置5分钟后自动隐藏
                    autoHideTimer = setTimeout(() => {
                        container.classList.remove('active');
                        autoHideTimer = null;
                    }, 180000); // 5分钟 = 300000毫秒 时间
                }
            }
        };





        // 鼠标悬停效果（仅PC端）
        if (!isMobile) {
            btn.addEventListener('mouseenter', () => {
                btn.style.opacity = '1';
            });
            btn.addEventListener('mouseleave', () => {
                btn.style.opacity = '0.3';
            });
        }

        document.body.appendChild(btn);
    }




    /**
     * 获取订单编号
     * @returns {Array} 订单编号数组
     *onlySelected默认为false：没有选中的就全部选中   true：只提取选中的单号。
     */
    function getOrderNumbers(onlySelected = false) {
        try {
            const rows = document.querySelectorAll('.el-table__body .el-table__row');
            if (!rows || rows.length === 0) return [];

            const orderNumbers = [];
            let hasChecked = false;

            if (onlySelected) {
                // 只提取选中行
                for (const row of rows) {
                    const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
                    if (checkbox && checkbox.checked) {
                        // 提取订单号
                        const orderNumber = extractOrderNumber(row);
                        if (orderNumber) orderNumbers.push(orderNumber);
                    }
                }
                return orderNumbers; // 如果没有选中，就是空数组
            } else {
                // 检查是否有选中的行，没有就全部选中
                for (const row of rows) {
                    const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
                    if (checkbox && checkbox.checked) {
                        hasChecked = true;
                        break;
                    }
                }

                for (const row of rows) {
                    if (hasChecked) {
                        const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
                        if (!checkbox || !checkbox.checked) continue;
                    }
                    const orderNumber = extractOrderNumber(row);
                    if (orderNumber) orderNumbers.push(orderNumber);
                }
                return orderNumbers;
            }
        } catch (e) {
            console.error('获取订单编号失败:', e);
            return [];
        }
    }

    function extractOrderNumber(row) {
        // 提取逻辑封装
        let orderNumberElement = row.querySelector('.ylt-link');
        if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
            orderNumberElement = row.querySelector('td:nth-child(2) .cell');
        }
        if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
            orderNumberElement = row.querySelector('td.el-table_1_column_2 .cell');
        }
        if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
            orderNumberElement = row.querySelector('td.el-table_2_column_21 .cell');
        }
        if (orderNumberElement && /^\d{11}$/.test(orderNumberElement.textContent.trim())) {
            return orderNumberElement.textContent.trim();
        }
        return null;
    }

    //获取订单编号旧版，没有勾选的就全部选中,已经停用
    function getOrderNumbers_old() {
        try {
            // 获取所有表格行
            const rows = document.querySelectorAll('.el-table__body .el-table__row');
            if (!rows || rows.length === 0) return [];

            const orderNumbers = [];
            let hasChecked = false;

            // 首先检查是否有选中的行
            for (const row of rows) {
                const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
                if (checkbox && checkbox.checked) {
                    hasChecked = true;
                    break;
                }
            }

            // 遍历所有行获取订单号
            for (const row of rows) {
                // 检查是否只获取选中的行
                if (hasChecked) {
                    const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
                    if (!checkbox || !checkbox.checked) continue;
                }

                // 尝试多种方式获取订单号
                let orderNumberElement = row.querySelector('.ylt-link'); // 订单审核页面
                if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
                    orderNumberElement = row.querySelector('td:nth-child(2) .cell'); // 订单查询页面
                }
                if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
                    orderNumberElement = row.querySelector('td.el-table_1_column_2 .cell'); // 分拨处理页面
                }
                if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
                    orderNumberElement = row.querySelector('td.el-table_2_column_21 .cell'); // 其他页面
                }
                if (!orderNumberElement || !/^\d{11}$/.test(orderNumberElement.textContent.trim())) {
                    continue;
                }

                const orderNumber = orderNumberElement.textContent.trim();
                if (/^\d{11}$/.test(orderNumber)) {
                    orderNumbers.push(orderNumber);
                }
            }

            return orderNumbers;
        } catch (e) {
            console.error('获取订单编号失败:', e);
            return [];
        }
    }

    // 创建条码/二维码显示界面
    //所有包含style.margin的地方（控制上下间距）
    //所有包含style.gap的地方（控制横向间距）
    //按钮的style.padding（控制按钮大小）
    function createBarcodeUI() {
        if (barcodeDisplay) {
            updateBarcodeDisplay();
            return barcodeDisplay;
        }

        barcodeDisplay = document.createElement('div');
        barcodeDisplay.id = 'barcode-display';

        // 关闭按钮（右上角）
        const closeBtn = document.createElement('button');
        closeBtn.id = 'barcode-close';
        closeBtn.innerHTML = '×';
        closeBtn.style.position = 'absolute';
        closeBtn.style.top = '10px';
        closeBtn.style.right = '10px';
        closeBtn.onclick = () => {
            document.body.removeChild(barcodeDisplay);
            barcodeDisplay = null;
        };

        // 标题（可根据需要调整下方margin）
        const title = document.createElement('h3');
        title.textContent = '订单条码/二维码';
        title.style.margin = '5px 0 10px 0'; // 上 右 下 左
        title.style.textAlign = 'center';

        // 选项区域（横向排列，增加间距）
        const optionsDiv = document.createElement('div');
        optionsDiv.id = 'barcode-options';
        optionsDiv.style.display = 'flex';
        optionsDiv.style.justifyContent = 'center';
        optionsDiv.style.gap = '20px'; // 选项间横向间距
        optionsDiv.style.margin = '0 0 0 0'; // 上 右 下 左

        // 单选按钮（可根据需要调整label样式）
        const createOption = (value, text) => {
            const container = document.createElement('label');
            container.style.display = 'flex';
            container.style.alignItems = 'center';
            container.style.gap = '5px';

            const input = document.createElement('input');
            input.type = 'radio';
            input.name = 'barcode-display-mode';
            input.value = value;
            input.checked = displayMode === value;
            input.onchange = () => {
                displayMode = value;
                updateBarcodeDisplay();
            };

            const span = document.createElement('span');
            span.textContent = text;

            container.append(input, span);
            return container;
        };

        optionsDiv.append(
            createOption('barcode', '条码'),
            createOption('qrcode', '二维码'),
            createOption('both', '两者都显示')
        );

        // 条码容器（可根据需要调整margin）
        const barcodeContainer = document.createElement('div');
        barcodeContainer.id = 'barcode-container';
        barcodeContainer.style.margin = '0 0'; // 上下 左右

        // 二维码容器（可根据需要调整margin）
        const qrcodeContainer = document.createElement('div');
        qrcodeContainer.id = 'qrcode-container';
        qrcodeContainer.style.margin = '0 0'; // 上下 左右

        // 导航区域（横向排列，增加间距）
        const navDiv = document.createElement('div');
        navDiv.id = 'barcode-nav';
        navDiv.style.display = 'flex';
        navDiv.style.justifyContent = 'center';
        navDiv.style.alignItems = 'center';
        navDiv.style.gap = '15px'; // 按钮间横向间距
        navDiv.style.margin = '15px 0 15px 0'; // 上 右 下 左

        // 上一条按钮
        const prevBtn = document.createElement('button');
        prevBtn.textContent = '上一条';
        prevBtn.style.padding = '6px 12px'; // 可根据需要调整
        prevBtn.onclick = () => {
            if (currentBarcodeIndex > 0) {
                currentBarcodeIndex--;
                updateBarcodeDisplay();
            }
        };

        // 计数器（可根据需要调整宽度）
        const counter = document.createElement('span');
        counter.id = 'barcode-counter';
        counter.style.minWidth = '80px';
        counter.style.textAlign = 'center';

        // 下一条按钮
        const nextBtn = document.createElement('button');
        nextBtn.textContent = '下一条';
        nextBtn.style.padding = '6px 12px'; // 与上一条保持一致
        nextBtn.onclick = () => {
            if (currentBarcodeIndex < barcodeData.length - 1) {
                currentBarcodeIndex++;
                updateBarcodeDisplay();
            }
        };

        // 保存全部按钮（绿色样式）
        const saveAllBtn = document.createElement('button');
        saveAllBtn.id = 'save-all-btn';
        saveAllBtn.textContent = '保存全部';
        saveAllBtn.style.padding = '6px 12px';
        saveAllBtn.style.backgroundColor = '#67c23a';
        saveAllBtn.style.color = 'white';
        saveAllBtn.onclick = saveAllBarcodes;

        // 组装导航区域
        navDiv.append(prevBtn, counter, nextBtn, saveAllBtn);

        // 组装所有元素
        barcodeDisplay.append(
            closeBtn,
            title,
            optionsDiv,
            barcodeContainer,
            qrcodeContainer,
            navDiv
        );

        document.body.appendChild(barcodeDisplay);
        return barcodeDisplay;
    }

    // 显示条码/二维码界面
    function showBarcodeUI(data) {
        if (data && data.length > 0) {
            barcodeData = data;
        } else {
            barcodeData = getOrderNumbers();
            if (barcodeData.length === 0) {
                alert('没有可用的订单号数据');
                return;
            }
        }

        currentBarcodeIndex = 0;
        createBarcodeUI();
        updateBarcodeDisplay();
    }

    // 更新条码显示
    function updateBarcodeDisplay() {
        if (!barcodeDisplay) return;

        const currentData = barcodeData[currentBarcodeIndex];
        const barcodeContainer = document.getElementById('barcode-container');
        const qrcodeContainer = document.getElementById('qrcode-container');

        barcodeContainer.innerHTML = '';
        qrcodeContainer.innerHTML = '';

        if (displayMode === 'barcode' || displayMode === 'both') {
            const barcodeSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            barcodeSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            barcodeSvg.id = 'barcode-svg';
            barcodeContainer.appendChild(barcodeSvg);

            try {
                JsBarcode(barcodeSvg, currentData, {
                    ...BARCODE_CONFIG,
                    xmlDocument: document
                });
            } catch (e) {
                console.error('生成条码失败:', e);
                barcodeContainer.innerHTML = '<div style="color:red;">条码生成失败，请确保订单号有效</div>';
            }
        }

        if (displayMode === 'qrcode' || displayMode === 'both') {
            QRCode.toCanvas(currentData, { width: 200 }, (error, canvas) => {
                if (error) {
                    console.error('生成二维码失败:', error);
                    qrcodeContainer.innerHTML = '<div style="color:red;">二维码生成失败</div>';
                } else {
                    qrcodeContainer.appendChild(canvas);
                    // 添加文本显示
                    const textDiv = document.createElement('div');
                    textDiv.className = 'qrcode-text';
                    textDiv.textContent = currentData;
                    qrcodeContainer.appendChild(textDiv);
                }
            });
        }

        document.getElementById('barcode-counter').textContent = `${currentBarcodeIndex + 1}/${barcodeData.length}`;
        document.querySelector('#barcode-nav button:first-child').disabled = currentBarcodeIndex === 0;
        document.querySelector('#barcode-nav button:nth-child(3)').disabled = currentBarcodeIndex === barcodeData.length - 1;
    }

    // 保存所有条码/二维码
    function saveAllBarcodes() {
        if (!barcodeData || barcodeData.length === 0) {
            alert('没有可保存的数据');
            return;
        }

        const saveBarcode = displayMode === 'barcode' || displayMode === 'both';
        const saveQrcode = displayMode === 'qrcode' || displayMode === 'both';

        barcodeData.forEach((data) => {
            const filenameBase = data.replace(/[^a-zA-Z0-9]/g, '_');

            // 保存条码
            if (saveBarcode) {
                try {
                    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                    JsBarcode(svg, data, {
                        ...BARCODE_CONFIG,
                        xmlDocument: document
                    });
                    const svgData = new XMLSerializer().serializeToString(svg);

                    const canvas = document.createElement('canvas');
                    canvas.width = 500;
                    canvas.height = 150;
                    const ctx = canvas.getContext('2d');

                    const img = new Image();
                    img.onload = function() {
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        canvas.toBlob((blob) => {
                            const url = URL.createObjectURL(blob);
                            const filename = displayMode === 'both'
                            ? `条码_${filenameBase}.png`
                            : `${filenameBase}.png`;
                            GM_download(url, filename);
                        }, 'image/png');
                    };
                    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
                } catch (e) {
                    console.error(`保存条码失败 (${data}):`, e);
                }
            }

            // 保存二维码
            if (saveQrcode) {
                try {
                    QRCode.toDataURL(data, { width: 200 }, (error, url) => {
                        if (!error) {
                            const filename = displayMode === 'both'
                            ? `二维码_${filenameBase}.png`
                            : `${filenameBase}.png`;
                            GM_download(url, filename);
                        } else {
                            console.error(`生成二维码失败 (${data}):`, error);
                        }
                    });
                } catch (e) {
                    console.error(`保存二维码失败 (${data}):`, e);
                }
            }
        });

        alert(`已开始保存 ${barcodeData.length} 个条码/二维码，请查看浏览器下载列表`);
    }





    // 创建单选按钮
    function createRadioOption(value, label, checked, onChange) {
        const container = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'barcode-display-mode';
        input.value = value;
        input.checked = checked;
        input.onchange = onChange;
        const span = document.createElement('span');
        span.textContent = label;
        container.append(input, span);
        return container;
    }

    // 新增的处理剪辑版二维码的函数
    async function handleClipboardBarcode() {
        try {
            // 首先检查是否有选中的文本
            const selectedText = window.getSelection().toString().trim();
            let textToEncode = selectedText;

            if (!textToEncode) {
                // 如果没有选中的文本，尝试从剪贴板获取
                try {
                    textToEncode = await navigator.clipboard.readText();
                } catch (e) {
                    console.error('读取剪贴板失败:', e);
                    alert('无法读取剪贴板内容，请确保已授予剪贴板访问权限\n或手动选择文本后重试');
                    return;
                }
            }

            if (!textToEncode) {
                alert('没有找到可用的文本，请先选择文本或复制内容到剪贴板');
                return;
            }

            // 处理文本内容 - 按换行符分割成数组
            const data = textToEncode.split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0);

            if (data.length === 0) {
                alert('没有找到有效的文本内容');
                return;
            }

            // 调用显示函数
            showBarcodeUI(data);
        } catch (e) {
            console.error('处理选中&剪辑版二维码失败:', e);
            alert('处理选中&剪辑版二维码时出错: ' + e.message);
        }
    }

    // 复制订单号
    function CopyDingdanBianHao(showAlert = true) {
        try {
            const orderNumbers = getOrderNumbers();
            if (orderNumbers.length === 0) {
                if (showAlert) alert('未找到可复制的订单号');
                return false;
            }

            const clipboardText = orderNumbers.join('\n');
            GM_setClipboard(clipboardText, "text");

            if (showAlert) {
                const message = `已复制${orderNumbers.length}个订单号：\n${clipboardText}`;
                alert(message);
            }
            return true;
        } catch (e) {
            if (showAlert) alert('复制订单号失败：' + e.message);
            return false;
        }
    }







    function autoFillAndLogin() {
        // 定位登录容器，避免干扰页面其他区域
        const loginContainer = document.querySelector('.login');
        if (!loginContainer) {
            console.error('未找到登录容器 .login');
            return;
        }

        // 获取密码输入框（type="password"），该输入框仅存在于密码登录面板中
        const passwordInput = loginContainer.querySelector('input[type="password"]');
        if (!passwordInput) {
            console.error('未找到密码输入框，请确保当前处于“密码登录”面板');
            return;
        }

        // 获取密码输入框所在的标签面板（.el-tab-pane）
        const tabPane = passwordInput.closest('.el-tab-pane');
        if (!tabPane) {
            console.error('未找到密码登录面板');
            return;
        }

        // 在同一面板内查找手机号码输入框（placeholder 为“手机号码”）
        const mobileInput = tabPane.querySelector('input[placeholder="手机号码"]');
        if (!mobileInput) {
            console.error('未找到手机号码输入框');
            return;
        }

        // 在同一面板内查找登录按钮（文本包含“登录平台端”）
        const loginButton = Array.from(tabPane.querySelectorAll('button')).find(
            (btn) => btn.textContent.includes('登录平台端')
        );
        if (!loginButton) {
            console.error('未找到登录按钮');
            return;
        }

        // 填充手机号码并触发 input 事件（确保 Vue 等框架能捕获到值变化）
        mobileInput.value = '19382031795';
        mobileInput.dispatchEvent(new Event('input', { bubbles: true }));

        // 填充密码并触发 input 事件
        passwordInput.value = '80801750';
        passwordInput.dispatchEvent(new Event('input', { bubbles: true }));

        // 点击登录按钮
        loginButton.click();

        console.log('已自动填充手机号和密码，并提交登录请求');
    }

    // 创建下拉菜单（优化版）
    function createDropdownButton(title, items) {
        const isMobile = isMobileDevice();
        const dropdown = document.createElement('div');
        dropdown.className = 'ylt-helper-dropdown';

        const button = document.createElement('button');
        button.textContent = title;
        button.style.padding = isMobile ? '8px 12px' : '5px 10px';
        button.style.fontSize = isMobile ? '16px' : '14px';

        const dropdownContent = document.createElement('div');
        dropdownContent.className = 'ylt-helper-dropdown-content';
        dropdownContent.style.minWidth = isMobile ? '160px' : '120px';

        // 内部函数：关闭所有下拉菜单
        const closeAllDropdowns = () => {
            document.querySelectorAll('.ylt-helper-dropdown-content').forEach(content => {
                content.style.display = 'none';
                content.dataset.isOpen = 'false';
            });
        };

        // 内部函数：切换当前下拉菜单
        const toggleCurrentDropdown = () => {
            const isOpen = dropdownContent.dataset.isOpen === 'true';

            if (!isOpen) {
                closeAllDropdowns();
                dropdownContent.style.display = 'block';
                dropdownContent.dataset.isOpen = 'true';
            } else {
                dropdownContent.style.display = 'none';
                dropdownContent.dataset.isOpen = 'false';
            }
        };

        // 初始化状态
        dropdownContent.dataset.isOpen = 'false';

        // 添加菜单项
        items.forEach(item => {
            const itemButton = document.createElement('button');
            itemButton.textContent = item.text;
            itemButton.style.padding = isMobile ? '12px 16px' : '8px 16px';
            itemButton.style.fontSize = isMobile ? '16px' : '14px';
            itemButton.onclick = (e) => {
                e.stopPropagation();
                item.action();
                dropdownContent.style.display = 'none';
                dropdownContent.dataset.isOpen = 'false';
            };
            dropdownContent.appendChild(itemButton);
        });

        // PC端 - 鼠标悬停效果
        if (!isMobile) {
            dropdown.addEventListener('mouseenter', () => {
                closeAllDropdowns();
                dropdownContent.style.display = 'block';
                dropdownContent.dataset.isOpen = 'true';
            });

            dropdown.addEventListener('mouseleave', () => {
                dropdownContent.style.display = 'none';
                dropdownContent.dataset.isOpen = 'false';
            });
        }

        // 移动端 - 点击效果
        if (isMobile) {
            button.onclick = (e) => {
                e.stopPropagation();
                toggleCurrentDropdown();
            };
        }

        // 点击页面其他位置关闭菜单
        document.addEventListener('click', (e) => {
            if (!dropdown.contains(e.target)) {
                closeAllDropdowns();
            }
        });

        dropdown.appendChild(button);
        dropdown.appendChild(dropdownContent);

        return dropdown;
    }







    // 打印功能
    function doPrint() {
        window.print();
    }

    // 快速搜索 IsSearchSendcompany  Ture 搜索发货企业   false 搜索所属企业
    function FastSearchonclick(searchText, IsSearchSendcompany = true) {
        try {
            // 1. 定义类型配置
            const types = [
                { type: 'sendCompanyName', label: '发货企业' },
                { type: 'companyName', label: '所属企业' }
            ];
            // 按参数排序：优先搜索指定的，另一个作为备选
            const [primary, fallback] = IsSearchSendcompany ? types : [...types].reverse();

            // 2. 辅助：获取输入框
            const getInput = (type) => document.querySelector(`label[for="${type}"] + .el-form-item__content .el-input__inner`);

            // 3. 尝试获取主输入框，不存在则切换备选
            let input = getInput(primary.type);
            if (!input) {
                showToast(`未找到${primary.label}，切换为${fallback.label}`, 1000);
                input = getInput(fallback.type);
                if (!input) {
                    alert('未找到发货企业或所属企业输入框');
                    return;
                }
            }

            // 4. 设置搜索值
            input.value = searchText;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));

            // 5. 清空另一个输入框（如果存在）
            const otherType = (input === getInput(primary.type)) ? fallback.type : primary.type;
            const otherInput = getInput(otherType);
            if (otherInput) {
                otherInput.value = '';
                otherInput.dispatchEvent(new Event('input', { bubbles: true }));
                otherInput.dispatchEvent(new Event('change', { bubbles: true }));
            }

            // 6. 点击搜索按钮
            const searchBtn = document.querySelector('button.el-button.el-button--primary span')?.closest('button');
            if (searchBtn && searchBtn.textContent.trim() === '搜索') {
                searchBtn.click();
            } else {
                // 若未直接找到，遍历查找
                const btns = Array.from(document.querySelectorAll('button.el-button.el-button--primary'));
                const found = btns.find(btn => btn.textContent.trim() === '搜索');
                found ? found.click() : alert('未找到搜索按钮');
            }
        } catch (e) {
            alert('快速搜索失败：' + e.message);
        }
    }



    // API请求 模拟请求 AuthToken(845138ac42174208870428210a4967e8)
    async function makeApiRequest(apiName, params) {
        try {
            const config = API_CONFIG[apiName];
            if (!config) {
                throw new Error(`未找到API配置: ${apiName}`);
            }

            /* 原方法：获取authToken方法，多个authToken排序使用第一个
            let authToken = null;
            const authTokenKeys = Object.keys(localStorage).filter(key => key.startsWith('AuthToken'));
            if (authTokenKeys.length > 0) {
                authTokenKeys.sort((a, b) => localStorage[b].length - localStorage[a].length);
                authToken = localStorage[authTokenKeys[0]].replace(/^"+|"+$/g, '').trim();
            }
            */

            let authToken = null;
            const authTokenKeys = Object.keys(localStorage).filter(key => key.startsWith('AuthToken'));

            if (authTokenKeys.length > 0) {
                // 优先选择包含845138的token
                const specialToken = authTokenKeys.find(k => k.includes('845138'));
                authTokenKeys.sort((a, b) => {
                    if (specialToken) return a === specialToken ? -1 : 1;
                    return localStorage[b].length - localStorage[a].length;
                });
                authToken = localStorage[authTokenKeys[0]].replace(/^"+|"+$/g, '').trim();
            }

            if (!authToken) {
                throw new Error('无法获取授权令牌，请确保已登录');
            }

            let body = config.bodyTemplate;
            for (const key in params) {
                body = body.replace(new RegExp(`\\$\\{${key}\\}`, 'g'), encodeURIComponent(params[key]));
            }

            const response = await fetch(config.url, {
                method: config.method,
                headers: {
                    'Authorization': authToken,
                    'Content-Type': config.contentType,
                },
                body: body,
                credentials: 'include'
            });

            if (!response.ok) {
                throw new Error(`HTTP错误: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error(`API请求失败: ${error.message}`);
            throw error;
        }
    }


    /**
 * 模拟微信小程序环境的请求函数 模拟请求
 * @param {string} url 请求地址
 * @param {string} method 请求方法（GET/POST等）
 * @param {string|FormData|null} body 请求体
 * @param {string} contentType Content-Type 头（可选）
 * @returns {Promise<Object>} 响应JSON
 */
    async function miniProgramRequest(url, method, body, contentType = null) {
        // 获取 authToken（与原有逻辑一致）
        let authToken = null;
        const authTokenKeys = Object.keys(localStorage).filter(key => key.startsWith('AuthToken'));
        if (authTokenKeys.length > 0) {
            const specialToken = authTokenKeys.find(k => k.includes('845138'));
            authTokenKeys.sort((a, b) => {
                if (specialToken) return a === specialToken ? -1 : 1;
                return localStorage[b].length - localStorage[a].length;
            });
            authToken = localStorage[authTokenKeys[0]].replace(/^"+|"+$/g, '').trim();
        }
        if (!authToken) {
            throw new Error('无法获取授权令牌，请确保已登录');
        }

        const headers = {
            'Authorization': authToken,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13) UnifiedPCWindowsWechat(0xf254191e) XWEB/19769',
            'Referer': 'https://servicewechat.com/wxa46a7a0154cee296/79/page-frame.html',
            'xweb_xhr': '1',
            'Accept': '*/*',
            'Accept-Language': 'zh-CN,zh;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Content-Type': 'application/json;charset=UTF-8',
            'Sec-Fetch-Site': 'cross-site',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Dest': 'empty',

        };
        if (contentType) {
            headers['Content-Type'] = contentType;
        }

        const response = await fetch(url, {
            method: method,
            headers: headers,
            body: body,
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        return await response.json();
    }



    // 修改配送路线（优化版）
    async function changeShippingRoute(apiName) {
        try {
            const orderNumbers = getOrderNumbers(true);
            if (orderNumbers.length === 0) {
                alert('未找到有效的订单号,请勾选订单');
                return;
            }

            const results = [];
            let resultMessage = "订单处理结果：\n\n";

            for (const orderCode of orderNumbers) {
                try {
                    const data = await makeApiRequest(apiName, { orderCode });
                    results.push({ success: true, orderCode, data });

                    // 提取message信息
                    const message = data.message || (data.data && data.data.message) || "操作成功";
                    resultMessage += `${orderCode} ${message}\n`;

                    console.log(`订单 ${orderCode} 处理结果:`, data);
                } catch (error) {
                    results.push({ success: false, orderCode, error: error.message });
                    resultMessage += `${orderCode} 处理失败: ${error.message}\n`;
                    console.error(`订单 ${orderCode} 处理失败:`, error);
                }
            }

            // 显示汇总结果
            alert(resultMessage);

            const successCount = results.filter(r => r.success).length;
            const failCount = results.filter(r => !r.success).length;
            console.log(`处理完成: ${successCount}成功, ${failCount}失败`);

        } catch (e) {
            alert(`操作发生错误: ${e.message}`);
        }
    }

    // 获取统计订单明细
    async function getOrderDetailsSummary(displayMode = 3) {
        try {
            const orderNumbers = getOrderNumbers();
            if (orderNumbers.length === 0) {
                alert('未找到有效的订单号');
                return;
            }

            // 创建进度提示元素
            const progress = document.createElement('div');
            progress.style.cssText = `
            position: fixed;
            top: 60px;
            left: 50%;
            transform: translateX(-50%);
            background: #409eff;
            color: white;
            padding: 8px 15px;
            border-radius: 4px;
            z-index: 99999;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
        `;
            document.body.appendChild(progress);

            const totalOrders = orderNumbers.length;
            let summary1 = [];
            let summary2 = {};
            let errorOrders = [];

            for (let i = 0; i < orderNumbers.length; i++) {
                const orderCode = orderNumbers[i];
                try {
                    // 更新进度提示
                    progress.textContent = `正在获取【${i+1}/${totalOrders}】 订单号：${orderCode}`;

                    const response = await makeApiRequest('orderInfo', { orderCode });

                    if (!response?.data?.main || !response.data.items) {
                        throw new Error('接口返回数据结构异常');
                    }

                    const orderNumber = response.data?.expand?.ordercode || orderCode;
                    const receiveName = response.data.main.receiveName || '未知收货人';
                    const companyName = response.data.main.receiveCompanyName || '未知单位';
                    const cityName = response.data.main.receiveCityAreaName || '未知城市';

                    const orderInfo = {
                        code: orderNumber,
                        receiveName: receiveName,
                        company: companyName,
                        city: cityName,
                        items: []
                    };

                    response.data.items.forEach(item => {
                        if (!item.durgName || item.num === undefined) {
                            errorOrders.push(`${orderNumber}：药品数据不完整`);
                            return;
                        }

                        const [itemName] = item.durgName.split('-');
                        const specification = item.trpInnerPacking || '无规格';
                        const batchNumber = item.facBatchNumber || '无批号';
                        const quantity = parseInt(item.num) || 0;

                        orderInfo.items.push(`${itemName}-${specification}-${batchNumber}-${quantity}`);

                        const summaryKey = `${itemName}-${specification}-${batchNumber}`;
                        summary2[summaryKey] = (summary2[summaryKey] || 0) + quantity;
                    });

                    summary1.push(orderInfo);
                } catch (e) {
                    errorOrders.push(`${orderCode}：${e.message}`);
                    console.error(`订单 ${orderCode} 处理失败:`, e);
                }

                // 添加短暂延迟避免UI卡顿
                await new Promise(resolve => setTimeout(resolve, 50));
            }

            // 移除进度提示
            progress.remove();

            // 构建结果文本
            let result = '';

            if ([1, 3].includes(displayMode)) {
                result += `▓▓▓ 按订单统计 (共${totalOrders}个订单) ▓▓▓\n`;
                summary1.forEach(order => {
                    result += `📦 订单号：${order.code}\n🏢 收货单位：${order.company} - ${order.receiveName}（${order.city}）\n`;
                    order.items.forEach(item => result += `    ├─ ${item}\n`);
                    result += '\n';
                });
            }

            if ([2, 3].includes(displayMode)) {
                result += `▓▓▓ 按品名+规格+批号汇总 (当前${totalOrders}个订单) ▓▓▓\n`;
                Object.entries(summary2).forEach(([key, count]) => {
                    const [name, spec, batch] = key.split('-');
                    result += `    ▸ ${name}-${spec}-${batch}-${count}件\n`;
                });
                result += '\n';
            }

            if (errorOrders.length > 0) {
                result += `⚠ 失败订单 (${errorOrders.length})：\n${errorOrders.join('\n')}`;
            }

            showDialog (result);

        } catch (e) {
            alert('统计失败：' + e.message);
            console.error('全局错误:', e);
        }
    }



    // 搜索通讯录辅助：根据 areaid 构造 el-cascader 需要的层级路径（省/市/区）
    function buildAreaPath(areaid) {
        if (!areaid || !Array.isArray(areaDataCache) || !areaDataCache.length) return null;
        const code = String(areaid);
        if (!/^\d{6}$/.test(code)) return null;
        const has = (c) => areaDataCache.some(item => String(item.code) === c);
        const path = [];
        const pCode = code.slice(0, 2) + '0000';
        const cCode = code.slice(0, 4) + '00';
        if (pCode !== code && has(pCode)) path.push(pCode);
        if (cCode !== code && has(cCode)) path.push(cCode);
        if (has(code)) path.push(code);
        return path.length ? path : null;
    }


    // 通过"输入关键字→点击建议项"填入 el-cascader（filterable 模式唯一可靠方式）
    async function fillCascader(cascaderEl, names) {
        const input = cascaderEl.querySelector('.el-input__inner');
        if (!input || !names?.length) return;
        const key = names[names.length - 1]; // 用最后一级（区/县）搜索

        input.focus();
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, key);
        input.dispatchEvent(new Event('input', { bubbles: true }));

        // 轮询等建议面板出现，点击完整匹配项
        for (let i = 0; i < 20; i++) {
            await new Promise(r => setTimeout(r, 80));
            const items = cascaderEl.querySelectorAll('.el-cascader__suggestion-item');
            for (const it of items) {
                if (names.every(n => it.textContent.includes(n))) {
                    it.click();
                    return;
                }
            }
        }
        input.blur(); // 超时兜底
    }



    //搜索通讯录辅助：将一条通讯录记录填入【收货人】表单（区分发货人/收货人，仅填收货人）
    async function fillReceiverInfo(rec) {
        if (!rec) return;
        // 用原生 setter（让 Vue 一定收到 input 事件）
        const setVal = (forId, value) => {
            const label = document.querySelector(`label[for="${forId}"]`);
            if (!label) return;
            const input = label.closest('.el-form-item')?.querySelector('.el-input__inner');
            if (!input) return;
            const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
            nativeSetter.call(input, value == null ? '' : String(value));
            input.dispatchEvent(new Event('input', { bubbles: true }));
        };

        const fillAll = () => {
            setVal('receiveCompanyName', rec.companyName || '');
            setVal('receiveName',        rec.name || '');
            setVal('receiveMobile',      rec.mobile || '');
            setVal('receivePhone',       rec.phone || '');
            setVal('receiveAddress',     rec.address || '');
        };

        // ① 先填其他字段
        fillAll();

        // ② 再填地区（走 focus → 输入 → 点建议）
        if (rec._areaNames?.length) {
            const label = document.querySelector('label[for="placeIds"]');
            const casEl = label?.closest('.el-form-item')?.querySelector('.el-cascader');
            if (casEl) {
                try { await fillCascader(casEl, rec._areaNames); } catch (e) {}
            }
        }

        // ③ 等 cascader 的重渲染副作用结束后，再补填一次
        await new Promise(r => setTimeout(r, 200));
        fillAll();
    }




    // 搜索通讯录收货人
    async function SearchReceiver() {
        try {
            // 1. 加载行政区数据（重试机制）
            if (!areaDataCache || (Array.isArray(areaDataCache) && areaDataCache.length === 0)) {
                if (areaDataLoadAttempted) areaDataLoadAttempted = false;
                await loadAreaData();
            }

            // 2. 类型选择对话框（按钮式）
            const searchType = await new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.style.cssText = `
                position: fixed;
                top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0,0,0,0.4);
                z-index: 99999;
                display: flex;
                justify-content: center;
                align-items: center;
            `;

                const dialog = document.createElement('div');
                dialog.style.cssText = `
                background: #fff;
                padding: 25px 30px;
                border-radius: 8px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.3);
                min-width: 280px;
                max-width: 90%;
            `;
                dialog.innerHTML = `
                <h3 style="margin-top:0; text-align:center; color:#409eff;">选择搜索类型</h3>
                <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center; margin:15px 0;">
                    ${[
                    ['companyName', '收货企业'],
                    ['name', '收货人'],
                    ['mobile', '手机'],
                    ['phone', '座机'],
                    ['address', '目的地']
                ].map(([value, label]) => `
                        <button class="search-type-btn" data-type="${value}"
                            style="padding:8px 18px; background:#409eff; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:14px; flex:1; min-width:80px;">
                            ${label}
                        </button>
                    `).join('')}
                </div>
                <div style="text-align:center; margin-top:10px;">
                    <button id="closeSearchDialog" style="padding:5px 20px; background:#909399; color:#fff; border:none; border-radius:4px; cursor:pointer;">取消</button>
                </div>
            `;

                overlay.appendChild(dialog);
                document.body.appendChild(overlay);

                dialog.querySelectorAll('.search-type-btn').forEach(btn => {
                    btn.onclick = () => {
                        overlay.remove();
                        resolve(btn.dataset.type);
                    };
                });

                dialog.querySelector('#closeSearchDialog').onclick = () => {
                    overlay.remove();
                    resolve(null);
                };

                overlay.onclick = (e) => {
                    if (e.target === overlay) {
                        overlay.remove();
                        resolve(null);
                    }
                };
            });

            if (!searchType) return;

            // 3. 关键字输入
            const typeName = getSearchTypeName(searchType);
            const keyword = prompt(`请输入${typeName}关键字：`);
            if (keyword === null || keyword.trim() === '') return;

            // 4. 构建请求参数
            const params = {
                companyName: '',
                name: '',
                mobile: '',
                phone: '',
                address: ''
            };
            params[searchType] = keyword.trim();

            // 5. 发送请求
            const response = await makeApiRequest('SearchInfo', params);

            if (!response?.data?.records?.length) {
                alert('未找到匹配的通讯录信息');
                return;
            }

            const totalBeforeDedup = response.data.records.length;
            let records = response.data.records;

            // 6. 去重（按五个字段组合）
            const seen = new Set();
            records = records.filter(rec => {
                const key = [
                    rec.companyName || '',
                    rec.name || '',
                    rec.mobile || '',
                    rec.phone || '',
                    rec.address || ''
                ].join('|||');
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

            if (records.length === 0) {
                alert('去重后无有效记录');
                return;
            }

            // 7. 预计算行政区划路径（areaDataCache 稍后会被清空）
            records.forEach(rec => {
                const codes = buildAreaPath(rec.areaid);
                if (codes) {
                    rec._areaNames = codes.map(c => {
                        const f = areaDataCache.find(x => String(x.code) === c);
                        return f ? f.name : '';
                    }).filter(Boolean);
                }
            });

            // 8. 格式化结果（行首带复选框，文本可自由选择复制）
            const escapeHtml = (str) => String(str == null ? '' : str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

            const rowsHtml = records.map((record, index) => {
                let areaName = record.areaid || '无区划';
                if (record.areaid && areaDataCache && areaDataCache.length) {
                    const found = areaDataCache.find(item => String(item.code) === String(record.areaid));
                    areaName = found ? found.name : `区划ID:${record.areaid}`;
                }
                const company = record.companyName || '单位：无';
                const name = record.name || '联系人：无';
                const mobile = record.mobile || '手机：无';
                const phone = record.phone || '座机：无';
                const address = record.address || '地址：无';
                const line = `#${index + 1} | ${company} | ${name} | ${mobile} | ${phone} | ${areaName} | ${address}`;
                return `
                    <div class="ylt-contact-row" data-idx="${index}"
                         style="padding:6px 8px;border-bottom:1px dashed #e4e7ed;display:flex;align-items:flex-start;gap:8px;font-size:13px;border-radius:4px;">
                        <input type="checkbox" class="ylt-contact-check" data-idx="${index}"
                               style="margin-top:3px;cursor:pointer;flex-shrink:0;width:16px;height:16px;">
                        <div class="ylt-contact-text"
                             style="white-space:pre;flex:1;user-select:text;cursor:text;">${escapeHtml(line)}</div>
                    </div>`;
            }).join('');

            // 9. 展示结果（勾选复选框 → 填入收货人 → 自动关闭）
            const header = `✅ 找到 ${totalBeforeDedup} 条通讯录记录，去重后 ${records.length} 条（勾选左侧复选框填入收货人）`;
            showDialog('', {
                title: header,
                width: 'auto',
                height: 'auto',
                buttons: [{ text: '关闭', value: null, primary: false }],
                contentStyle: 'white-space: normal; overflow-x: auto; font-size: 13px; line-height: 1.6;',
                htmlContent: rowsHtml,
                onRendered: (box, alertBox) => {
                    // 行 hover 高亮
                    box.querySelectorAll('.ylt-contact-row').forEach(rowEl => {
                        rowEl.addEventListener('mouseenter', () => { rowEl.style.background = '#ecf5ff'; });
                        rowEl.addEventListener('mouseleave', () => { rowEl.style.background = ''; });
                    });

                    // 复选框勾选事件
                    box.querySelectorAll('.ylt-contact-check').forEach(chk => {
                        chk.addEventListener('change', async () => {   // ← async
                            if (!chk.checked) return;
                            const rec = records[Number(chk.dataset.idx)];
                            if (!rec) return;

                            const closeBtn = alertBox.querySelector('.ylt-alert-close');
                            if (closeBtn) closeBtn.click();   // 先关，避免遮挡下拉

                            await fillReceiverInfo(rec);      // 再填
                            showToast('✅ 已填入收货人信息');
                        });
                    });
                }
            });

            areaDataCache = null;

        } catch (e) {
            console.error('搜索流程异常:', e);
            alert('操作失败：' + (e.message || '未知错误'));
        }
    }




    // 辅助函数：获取搜索通讯录类型的中文名称
    function getSearchTypeName(type) {
        const names = {
            companyName: '收货企业',
            name: '收货人',
            mobile: '手机',
            phone: '座机',
            address: '目的地'
        };
        return names[type] || type;
    }




    // 加载行政区划数据（只加载一次）
    //https://gitee.com/modood/Administrative-divisions-of-China/raw/master/dist/areas.json
    //https://gitee.com/canqing86/other/raw/master/areas.json
    async function loadAreaData() {
        if (areaDataCache && areaDataCache.length) return areaDataCache;
        if (areaDataLoadAttempted) return areaDataCache;
        areaDataLoadAttempted = true;

        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: "GET",
                url: "https://gitee.com/modood/Administrative-divisions-of-China/raw/master/dist/areas.json",
                // url: "https://gitee.com/canqing86/other/raw/master/areas.json",
                onload: function(response) {
                    try {
                        areaDataCache = JSON.parse(response.responseText);
                        resolve(areaDataCache);
                    } catch (e) {
                        console.error("解析 JSON 失败:", e);
                        areaDataCache = [];
                        resolve(areaDataCache);
                    }
                },
                onerror: function(error) {
                    console.error("请求失败:", error);
                    areaDataCache = [];
                    resolve(areaDataCache);
                }
            });
        });
    }



    // 设置开始日期为今天
    function setBeginDateToToday() {
        // 1. 定位输入框
        const label = document.querySelector('label[for="beginTime"]');
        if (!label) {
            console.warn('未找到开始日期标签');
            return;
        }
        const input = label.parentElement.querySelector('.el-input__inner');
        if (!input) {
            console.warn('未找到开始日期输入框');
            return;
        }

        // 2. 生成今日日期（备用）
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        const dateStr = `${year}/${month}/${day}`;

        // 3. 先聚焦并点击，打开日期面板
        input.focus();
        input.click();

        // 4. 轮询检测面板是否出现，并点击“今天”按钮
        let handled = false;
        const checkInterval = setInterval(() => {
            if (handled) return;

            // 查找当前可见的日期面板
            const panel = document.querySelector('.el-picker-panel:not([style*="display:none"])');
            if (panel) {
                // 查找“今天”或“此刻”按钮
                const todayBtn = panel.querySelector('.el-picker-panel__link-btn');
                if (todayBtn && (todayBtn.textContent.includes('今天') || todayBtn.textContent.includes('此刻'))) {
                    // 点击“今天”按钮
                    todayBtn.click();
                    // 触发输入框事件，确保 Vue 模型更新
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                    input.blur();
                    handled = true;
                    clearInterval(checkInterval);
                    console.log('✅ 已通过点击“今天”设置开始日期');
                    return;
                }
            }

            // 超时（3秒）后回退到直接设置
            if (!handled) {
                // 检查是否已过 3 秒
                if (!window._setBeginDateStart) {
                    window._setBeginDateStart = Date.now();
                }
                if (Date.now() - window._setBeginDateStart > 3000) {
                    // 直接设置值并触发完整事件
                    input.value = dateStr;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                    input.blur();
                    handled = true;
                    clearInterval(checkInterval);
                    delete window._setBeginDateStart;
                    console.warn('⚠️ 未找到“今天”按钮，使用直接设置');
                }
            }
        }, 100);
    }




    //装卸结算过审
    function stevedoreAuditLoop() {
        const times = prompt("请输入要执行的审核次数：", "3");
        if (times === null) return;
        const repeatCount = parseInt(times, 10);
        if (isNaN(repeatCount) || repeatCount <= 0) {
            alert("请输入有效的正整数");
            return;
        }

        let current = 0;

        function wait(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        }

        async function runCycle() {
            console.log(`开始第 ${current + 1} 次循环`);

            // 第一步：点击“审核”按钮
            const auditBtn = Array.from(document.querySelectorAll('.el-button')).find(b => b.textContent.trim() === '审核');
            if (auditBtn) {
                auditBtn.click();
                console.log('已点击“审核”');
            } else {
                console.warn('未找到“审核”按钮，停止循环');
                return;
            }

            await wait(1000);

            // 第二步：点击“过审”按钮（在弹窗内）
            const overAuditBtn = Array.from(document.querySelectorAll('.el-button')).find(b => b.textContent.trim() === '过审');
            if (overAuditBtn) {
                overAuditBtn.click();
                console.log('已点击“过审”');
            } else {
                console.warn('未找到“过审”按钮，停止循环');
                return;
            }

            await wait(1000);

            // 第三步：点击“确定”按钮（使用 unsafeWindow 构造真实鼠标事件）
            const confirmBtn = document.querySelector('.el-message-box__btns .el-button--primary');
            if (confirmBtn) {
                // 使用 unsafeWindow 创建事件，确保 view 是原始窗口
                const MouseEventClass = (unsafeWindow || window).MouseEvent;
                const clickEvent = new MouseEventClass('click', {
                    view: unsafeWindow || window,
                    bubbles: true,
                    cancelable: true
                });
                confirmBtn.dispatchEvent(clickEvent);
                console.log('已触发“确定”按钮的真实点击事件');
            } else {
                console.warn('未找到“确定”按钮，停止循环');
                return;
            }

            current++;
            if (current < repeatCount) {
                console.log(`等待5秒后开始下一次循环...`);
                await wait(5000);
                runCycle();
            } else {
                console.log('所有循环执行完毕');
            }
        }

        runCycle();
    }


    // 入仓揽货入口：有记录 → 弹窗选数据源；无记录 → 直接走原逻辑
    async function handleDistributionClick() {
        if (recordedOrderCodes.length === 0) {
            return distributionBathScanOrder();// 无记录，原样执行
        }

        const selectedCodes = getOrderNumbers(true);
        const choice = await showDialog(
            `📌 【1】累计订单号记录 ${recordedOrderCodes.length} 个订单号：\n${recordedOrderCodes.join(', ')}\n\n` +
            `✅ 【2】当前勾选 ${selectedCodes.length} 个订单：\n${selectedCodes.length ? selectedCodes.join(', ') : '（无勾选）'}\n\n` +
            `请选择本次【入仓揽货】操作的数据来源：`,
            {
                title: '选择操作来源',
                buttons: [
                    { text: '【1】操作记录的订单号', value: 'recorded', primary: true },
                    { text: '【2】操作勾选的订单', value: 'selected', primary: false  },
                    { text: '【3】清除订单号记录', value: 'clear',    primary: false },
                    { text: '取 消', value: null,       primary: false }
                ],
                width: 'auto',
                height: 'auto'
            }
        );

        if (choice === 'selected') {
            if (selectedCodes.length === 0) { alert('当前没有勾选任何订单'); return; }
            return distributionBathScanOrder(); // 走原逻辑
        }
        if (choice === 'recorded') {
            return distributionBathScanOrder([...recordedOrderCodes]);// 传入记录订单号
        }
        if (choice === 'clear') {
            // ★ 清除记录：清空变量 + 恢复按钮文字 + 提示
            if (!confirm(`确定清除全部 ${recordedOrderCodes.length} 个记录的订单号吗？`)) return;
            recordedOrderCodes = [];
            const recBtn = [...document.querySelectorAll('#ylt-helper-container button')]
            .find(b => b.textContent.startsWith('【记录】勾选订单号'));
            if (recBtn) recBtn.textContent = '【记录】勾选订单号';
            showToast('✅ 已清除全部记录', 1500);
            return; // 清除后不执行入仓揽货，用户可重新点击
        }
        // choice === null：用户取消，什么都不做
    }



    //入仓揽货主执行程序
    async function distributionBathScanOrder(overrideOrderCodes = null) {
        try {
            // 辅助函数：获取字符串显示宽度（中文/全角=2，英文/数字/半角符号=1）
            function getDisplayWidth(str) {
                let width = 0;
                for (let i = 0; i < str.length; i++) {
                    const code = str.charCodeAt(i);
                    if (code >= 0xFF00 && code <= 0xFFEF) {
                        width += 2; // 全角字符
                    } else if (code >= 0x4E00 && code <= 0x9FA5) {
                        width += 2; // 常用汉字
                    } else if (code >= 0x3400 && code <= 0x4DBF) {
                        width += 2; // 扩展汉字
                    } else if (code > 0xFF && code !== 0x3000) {
                        width += 2; // 其他Unicode中文字符
                    } else {
                        width += 1; // ASCII
                    }
                }
                return width;
            }

            // 辅助函数：用空格填充到指定显示宽度（右侧填充）
            function padToWidth(str, targetWidth) {
                const curWidth = getDisplayWidth(str);
                if (curWidth >= targetWidth) return str;
                const needSpaces = targetWidth - curWidth;
                return str + ' '.repeat(needSpaces);
            }

            // 1. 获取订单号列表
            let orderNumbers = (overrideOrderCodes && overrideOrderCodes.length > 0)
            ? [...overrideOrderCodes]
            : getOrderNumbers(true);
            if (orderNumbers.length === 0) {
                alert('请勾选订单，未找到有效的订单号');
                return;
            }

            // 1.1 检查重复订单号
            const uniqueOrderNumbers = [...new Set(orderNumbers)];
            if (uniqueOrderNumbers.length !== orderNumbers.length) {
                const duplicates = orderNumbers.filter((item, index) => orderNumbers.indexOf(item) !== index);
                const dupMsg = `检测到重复的订单号：${[...new Set(duplicates)].join('、')}\n请取消勾选重复项后重试。`;
                alert(dupMsg);
                return;
            }

            // 2. 创建进度提示元素
            const progress = document.createElement('div');
            progress.style.cssText = `
            position: fixed;
            top: 60px;
            left: 50%;
            transform: translateX(-50%);
            background: #409eff;
            color: white;
            padding: 8px 15px;
            border-radius: 4px;
            z-index: 99999;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
            font-size: 14px;
        `;
            document.body.appendChild(progress);

            // 3. 逐个检测订单状态，并收集件数
            const orderDetails = [];
            let hasBlocked = false;
            let totalBoxSum = 0;

            for (let i = 0; i < orderNumbers.length; i++) {
                const orderCode = orderNumbers[i];
                progress.textContent = `正在检测订单状态 (${i+1}/${orderNumbers.length}) : ${orderCode}`;

                try {
                    const scanBody = `uid=845138ac42174208870428210a4967e8&orderCode=${orderCode}`;
                    const resp = await miniProgramRequest(
                        'https://ylt.cdhywl.cn/center.web//orderCenterProces/scanOrderByCode',
                        'POST',
                        scanBody,
                        'application/x-www-form-urlencoded;charset=UTF-8'
                    );

                    const orderInfo = (resp.data && Array.isArray(resp.data) && resp.data[0]) ? resp.data[0] : null;

                    let statusDesc = '';
                    let isBlocked = false;
                    let totalBox = 0;
                    let companyName = '';

                    if (!orderInfo) {
                        statusDesc = '❌ 不能分拨';
                        isBlocked = true;
                        companyName = '未知公司';
                    } else {
                        totalBox = parseInt(orderInfo.totalBox) || 0;
                        totalBoxSum += totalBox;
                        companyName = orderInfo.companyName || '无公司名称';
                        switch (orderInfo.orderStatus) {
                            case 1:
                                statusDesc = '❌ 待取货';
                                isBlocked = true;
                                break;
                            case 2:
                                statusDesc = '✅ 待入库';
                                break;
                            case 4:
                                statusDesc = '❌ 待出库';
                                isBlocked = true;
                                break;
                            default:
                                statusDesc = `⚠️ 未知状态 (${orderInfo.orderStatus})`;
                                isBlocked = true;
                        }
                    }
                    orderDetails.push({ orderCode, totalBox, statusDesc, isBlocked, companyName });
                    if (isBlocked) hasBlocked = true;
                } catch (err) {
                    orderDetails.push({
                        orderCode,
                        totalBox: 0,
                        statusDesc: `❌ 检测失败: ${err.message}`,
                        isBlocked: true,
                        companyName: '检测异常'
                    });
                    hasBlocked = true;
                }
            }
            progress.remove();

            // 4. 构建汇总信息（对齐格式：公司名占24个显示宽度，件数占3位数字右对齐）
            let summary = '📋 订单状态结果：\n\n';
            for (const det of orderDetails) {
                // 公司名填充到22个显示宽度（约12个汉字）
                const formattedCompany = padToWidth(det.companyName, 22);
                // 件数格式：右对齐3位数字 + "件"
                const formattedBox = `${det.totalBox}`.padStart(3, ' ') + '件';
                summary += `${det.orderCode} ｜ ${formattedCompany} ｜ ${formattedBox} ｜ ${det.statusDesc}\n`;
            }
            // 增加订单数量统计（总单数和总件数）
            summary += `\n📊 已选待处理订单：${orderNumbers.length}单 ，合计：${totalBoxSum}件`;

            // 5. 弹窗询问
            const shouldContinue = await showDialog(summary, {
                title: '订单状态汇总',
                buttons: hasBlocked
                ? [{ text: '取 消', value: false, primary: false }]
                : [
                    { text: '确 定', value: true, primary: true },
                    { text: '取 消', value: false, primary: false }
                ],
                width: 'auto',
                height: 'auto',
                draggable: true
            });
            if (!shouldContinue) return;

            // 6. 执行入仓揽货请求
            const now = new Date();
            const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
            const orderCodesParam = orderNumbers.join(',');

            const loadingDiv = document.createElement('div');
            loadingDiv.style.cssText = progress.style.cssText;
            loadingDiv.textContent = '正在执行入仓揽货，请稍候...';
            loadingDiv.style.background = '#67c23a';
            document.body.appendChild(loadingDiv);

            let distributionResp = null;
            let recordCode = '';
            let saveRecordSuccess = false;

            try {
                // 6.1 入仓揽货
                const distributionBody = `uid=845138ac42174208870428210a4967e8&time=${encodeURIComponent(timeStr)}&orderCodes=${encodeURIComponent(orderCodesParam)}&desc=&pics=`;
                distributionResp = await miniProgramRequest(
                    'https://ylt.cdhywl.cn/center.web//orderCenterProces/distributionBathScanOrder',
                    'POST',
                    distributionBody,
                    'application/x-www-form-urlencoded;charset=UTF-8'
                );

                // 6.2 入仓揽货成功后，调用保存记录接口
                if (distributionResp && distributionResp.success === true) {
                    const saveRequestBody = {
                        sourceid: "chengduhuayao",
                        addFlag: 0,
                        operateType: 1,
                        orderCodes: orderCodesParam,
                        dispatchId: "",
                        totalBox: totalBoxSum,
                        operateRemark: ""
                    };
                    const saveResp = await miniProgramRequest(
                        'https://ylt.cdhywl.cn/center.web/storehouse/saveRecord',
                        'POST',
                        JSON.stringify(saveRequestBody),
                        'application/json;charset=UTF-8'
                    );
                    if (saveResp && saveResp.success === true) {
                        saveRecordSuccess = true;
                        recordCode = saveResp.data || '';
                    }
                }
            } catch (err) {
                loadingDiv.remove();
                showDialog(`入仓揽货或保存记录失败：${err.message}`);
                return;
            }
            loadingDiv.remove();

            // 7. 显示最终结果
            let resultMsg = '';

            // 用了"记录的订单号"且入仓成功 → 清空记录并同步按钮文字
            if (overrideOrderCodes && overrideOrderCodes.length > 0
                && distributionResp && distributionResp.success === true) {
                recordedOrderCodes = [];
                const recBtn = [...document.querySelectorAll('#ylt-helper-container button')]
                .find(b => b.textContent.startsWith('【记录】勾选订单号'));
                if (recBtn) recBtn.textContent = '【记录】勾选订单号';
                resultMsg += `🧹 已清空累计记录的订单号\n\n`;
            }

            if (recordCode) {
                resultMsg += `🎉 入库单号：${recordCode}\n\n`;
            } else if (distributionResp && distributionResp.success === true && !saveRecordSuccess) {
                resultMsg += `⚠️ 保存记录失败，请手动处理\n\n`;
            }

            if (distributionResp && distributionResp.data && Array.isArray(distributionResp.data)) {
                resultMsg += '📦 入仓揽货结果：\n';
                for (const item of distributionResp.data) {
                    resultMsg += item.success
                        ? `✅ ${item.orderCode} : 成功\n`
                    : `❌ ${item.orderCode} : 失败 (${item.errorMsg || '未知错误'})\n`;
                }
            } else {
                resultMsg += '⚠️ 入仓揽货响应异常，未获取到有效结果。';
            }

            showDialog(resultMsg, { title: '操作完成', width: 'auto', height: 'auto' });

        } catch (err) {
            console.error('distributionBathScanOrder 执行出错：', err);
            alert('入仓揽货流程出错：' + err.message);
        }
    }



    /**
 * 华药宝湾仓库批量管理工具（动态进度版）
 * 功能：
 *   1. 导出全量库位（CSV）
 *   2. 从剪贴板批量更新库位（格式：id\twarehouseId\t新库位名\t新描述）
 *   3. 从剪贴板批量创建库位（格式：库位名\t描述）
 * 进度提示：页面顶部中央会显示动态进度条，不再使用 alert 阻塞
 * 调用方法：HuaYaoWarehouseTool()
 */
    function HuaYaoWarehouseTool() {
        (async function() {
            const BASE = 'https://ylt.cdhywl.cn/center.web';
            const PAGE_SIZE = 200;
            const REQUEST_DELAY_MS = 1000;

            // 创建/更新/移除进度提示元素
            function createProgressElement() {
                const div = document.createElement('div');
                div.id = 'huaYaoProgress';
                div.style.cssText = `
                position: fixed;
                top: 60px;
                left: 50%;
                transform: translateX(-50%);
                background: #409eff;
                color: white;
                padding: 8px 15px;
                border-radius: 4px;
                z-index: 99999;
                box-shadow: 0 2px 10px rgba(0,0,0,0.2);
                font-size: 14px;
                font-family: monospace;
                white-space: nowrap;
            `;
                document.body.appendChild(div);
                return div;
            }
            function updateProgress(el, text) { if (el) el.innerText = text; }
            function removeProgress(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }

            // Token 获取（支持多选）
            function cleanToken(v) { return typeof v === 'string' ? v.replace(/^"|"$/g, '').trim() : ''; }
            function getAuthTokenFromStorage() {
                const candidates = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('AuthToken(')) {
                        let val = localStorage.getItem(key);
                        val = cleanToken(val);
                        candidates.push({ source: 'localStorage', key, value: val });
                    }
                }
                if (candidates.length === 0) {
                    for (let i = 0; i < sessionStorage.length; i++) {
                        const key = sessionStorage.key(i);
                        if (key && key.startsWith('AuthToken(')) {
                            let val = sessionStorage.getItem(key);
                            val = cleanToken(val);
                            candidates.push({ source: 'sessionStorage', key, value: val });
                        }
                    }
                }
                if (candidates.length === 0) {
                    alert('未检测到 AuthToken，请手动输入');
                    let manual = prompt('请输入 token（纯值，不要 Bearer 前缀）:');
                    return manual ? cleanToken(manual) : null;
                }
                if (candidates.length === 1) {
                    console.log(`✅ 自动选择: ${candidates[0].key}`);
                    return candidates[0].value;
                }
                let msg = '检测到多个 AuthToken，建议使用AuthToken(845138ac42174208870428210a4967e8)，\n请选择：\n';
                candidates.forEach((c, idx) => msg += `${idx+1}. ${c.key}\n`);
                const choice = prompt(msg, '2');
                const idx = parseInt(choice, 10) - 1;
                if (isNaN(idx) || idx < 0 || idx >= candidates.length) { alert('无效选择'); return null; }
                console.log(`✅ 已选择: ${candidates[idx].key}`);
                return candidates[idx].value;
            }

            let authToken = getAuthTokenFromStorage();
            if (!authToken) { alert('无 token，退出'); return; }

            const headers = { 'Authorization': authToken, 'Content-Type': 'application/x-www-form-urlencoded' };
            async function post(url, bodyParams = {}) {
                const body = new URLSearchParams(bodyParams).toString();
                const resp = await fetch(url, { method: 'POST', headers, body, credentials: 'include' });
                return resp.json();
            }
            const sleep = ms => new Promise(r => setTimeout(r, ms));

            // 1. 导出库位
            async function fetchAllLocations() {
                let allRecords = [], offset = 0, total = 0, pageNum = 1;
                const prog = createProgressElement();
                updateProgress(prog, '正在获取库位数据...');
                while (true) {
                    const params = {
                        _size: PAGE_SIZE,
                        _offset: offset,
                        warehouseName: '华药宝湾仓库',
                        warehouseId: 'fb1102aa8fa74417bbd2e0df40efc3ff',
                        locationName: '',
                        description: ''
                    };
                    try {
                        const result = await post(`${BASE}/warehouse/findPageWarehouseLocations`, params);
                        if (result.code !== 200 || !result.data) throw new Error(`API 错误: ${result.message}`);
                        const records = result.data.records || [];
                        total = result.data.total || 0;
                        allRecords.push(...records);
                        updateProgress(prog, `获取库位中... 第${pageNum}页 | 累计${allRecords.length}/${total}`);
                        if (records.length < PAGE_SIZE) break;
                        offset += PAGE_SIZE;
                        pageNum++;
                        await sleep(100);
                    } catch (err) {
                        console.error('获取失败', err);
                        alert('获取库位失败：' + err.message);
                        removeProgress(prog);
                        return [];
                    }
                }
                removeProgress(prog);
                console.log(`共获取 ${allRecords.length} 条`);
                return allRecords;
            }
            function downloadCSV(data, filename) {
                // 列顺序：id, warehouseId, 原库位名, 原描述, 新库位名, 新描述
                const rows = data.map(item => [
                    item.id, item.warehouseId || '', item.locationName, item.description || '',
                    item.locationName, item.description || ''
                ]);
                rows.unshift(['id', 'warehouseId', '原库位名', '原描述', '新库位名', '新描述']);
                const csv = rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
                const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = filename;
                a.click();
                URL.revokeObjectURL(a.href);
                alert(`✅ 导出完成！\n文件：${filename}\n共 ${data.length} 条记录。`);
            }

            // 2. 批量更新（从剪贴板，格式：id\twarehouseId\t原库位名\t原描述\t新库位名\t新描述）
            async function batchUpdateFromClipboard() {
                let text;
                try { text = await navigator.clipboard.readText(); } catch(e) { alert('无法读取剪贴板，请授权'); return; }
                if (!text.trim()) { alert('剪贴板为空'); return; }
                const lines = text.trim().split(/\r?\n/);
                const updates = [];
                for (let line of lines) {
                    line = line.trim();
                    if (!line) continue;
                    const parts = line.split('\t');
                    // 需要至少5列（id, warehouseId, 原库位名, 原描述, 新库位名），第6列新描述可选
                    if (parts.length < 5) {
                        alert(`格式错误：行“${line.substring(0,50)}” 列数不足（需要 id, warehouseId, 原库位名, 原描述, 新库位名）`);
                        return;
                    }
                    let id = parts[0].trim();
                    let warehouseId = parts[1].trim();
                    let newName = parts[4].trim();   // 第5列：新库位名
                    let newDesc = parts.length > 5 ? parts[5].trim() : ''; // 第6列：新描述
                    if (!id.match(/^[a-f0-9]{32}$/i) && !id.match(/^[a-f0-9]{8}-?/i)) { alert(`无效id: ${id}`); return; }
                    if (!warehouseId.match(/^[a-f0-9]{32}$/i) && !warehouseId.match(/^[a-f0-9]{8}-?/i)) { alert(`无效warehouseId: ${warehouseId}`); return; }
                    if (!newName) { alert(`新库位名不能为空: ${line}`); return; }
                    updates.push({ id, warehouseId, newLocationName: newName, newDescription: newDesc });
                }
                if (!updates.length) { alert('无有效数据'); return; }
                const preview = text.substring(0,100) + (text.length>100?'...':'');
                if (!confirm(`预览（前100字符）：\n${preview}\n\n共检测到 ${updates.length} 条更新记录，是否继续？`)) return;

                const prog = createProgressElement();
                let success = 0, fail = 0;
                for (let i=0; i<updates.length; i++) {
                    const { id, warehouseId, newLocationName, newDescription } = updates[i];
                    updateProgress(prog, `🔄 更新中：${i+1}/${updates.length} | ${newLocationName}`);
                    try {
                        const res = await post(`${BASE}/warehouse/saveOrUpdateWarehouseLocation`, {
                            id, warehouseId, locationName: newLocationName, description: newDescription
                        });
                        if (res.code === 200 && res.success) success++;
                        else fail++;
                    } catch(e) { fail++; }
                    await sleep(REQUEST_DELAY_MS);
                }
                removeProgress(prog);
                alert(`批量更新结束\n成功: ${success}\n失败: ${fail}`);
            }

            // 3. 批量创建（从剪贴板，格式：库位名\t描述）
            async function batchCreateFromClipboard() {
                let warehouseId = prompt('请输入仓库ID（默认华药宝湾仓库 fb1102aa8fa74417bbd2e0df40efc3ff）:', 'fb1102aa8fa74417bbd2e0df40efc3ff');
                if (!warehouseId) return;
                warehouseId = warehouseId.trim();
                let text;
                try { text = await navigator.clipboard.readText(); } catch(e) { alert('无法读取剪贴板'); return; }
                if (!text.trim()) { alert('剪贴板为空'); return; }
                const lines = text.trim().split(/\r?\n/);
                const creates = [];
                for (let line of lines) {
                    line = line.trim();
                    if (!line) continue;
                    const parts = line.split('\t');
                    let name = parts[0].trim();
                    let desc = parts.length > 1 ? parts[1].trim() : '';
                    if (name) creates.push({ locationName: name, description: desc });
                }
                if (!creates.length) { alert('无效数据，格式应为：库位名\t描述（每行一条）'); return; }
                const preview = text.substring(0,100) + (text.length>100?'...':'');
                if (!confirm(`预览（前100字符）：\n${preview}\n\n将创建 ${creates.length} 个库位到仓库 ${warehouseId}，继续吗？`)) return;

                const prog = createProgressElement();
                let success = 0, fail = 0;
                for (let i=0; i<creates.length; i++) {
                    const { locationName, description } = creates[i];
                    updateProgress(prog, `🏗️ 创建中：${i+1}/${creates.length} | ${locationName}`);
                    try {
                        const res = await post(`${BASE}/warehouse/saveOrUpdateWarehouseLocation`, {
                            id: '', warehouseId, locationName, description
                        });
                        if (res.code === 200 && res.success) success++;
                        else fail++;
                    } catch(e) { fail++; }
                    await sleep(REQUEST_DELAY_MS);
                }
                removeProgress(prog);
                alert(`批量创建结束\n成功: ${success}\n失败: ${fail}`);
            }

            // 主菜单（增加格式说明）
            const menuMsg = `请选择操作：
1 - 导出库位到 CSV
2 - 批量更新（剪贴板格式：id\twarehouseId\t原库位名\t原描述\t新库位名\t新描述）
3 - 批量创建（剪贴板格式：库位名\t描述）`;
            const action = prompt(menuMsg, '1');
            if (action === '1') {
                const locations = await fetchAllLocations();
                if (locations.length) downloadCSV(locations, `库位导出_${Date.now()}.csv`);
            } else if (action === '2') {
                await batchUpdateFromClipboard();
            } else if (action === '3') {
                await batchCreateFromClipboard();
            } else {
                alert('无效选项');
            }
        })();
    }




    //添加通讯录删除按钮，并且在1分钟后释放
    let addDeleteButtonsToReceiverTable = (function() {
        let active = false;
        let timer = null;

        // 辅助函数：移除所有删除按钮并恢复样式
        function removeAll() {
            const btns = document.querySelectorAll('.ylt-inline-delete');
            if (btns.length) {
                btns.forEach(btn => btn.remove());
                document.querySelectorAll('td:first-child .cell').forEach(cell => {
                    if (cell.style.display === 'flex') {
                        cell.style.display = '';
                        cell.style.alignItems = '';
                        cell.style.gap = '';
                    }
                });
            }
        }

        // 辅助函数：添加删除按钮（核心逻辑）
        function addInternal() {
            // 查找可见的收货人通讯录弹窗
            let popover = null;
            const popovers = document.querySelectorAll('.el-popover, .el-dialog, .ylt-dialog, [role="tooltip"]');
            for (const el of popovers) {
                const style = window.getComputedStyle(el);
                if (style.display === 'none' || style.visibility === 'hidden') continue;
                if (el.innerText.includes('收货人通讯录')) {
                    popover = el;
                    break;
                }
            }
            if (!popover) {
                alert('未找到收货人通讯录弹窗，请先打开并等待数据加载完成');
                return false;
            }

            const tableDiv = popover.querySelector('.el-table');
            if (!tableDiv) { alert('未找到表格'); return false; }
            const tableVue = tableDiv.__vue__;
            if (!tableVue) { alert('无法获取表格实例'); return false; }

            const getCurrentData = () => {
                if (tableVue.store && tableVue.store.states && Array.isArray(tableVue.store.states.data))
                    return tableVue.store.states.data;
                if (Array.isArray(tableVue.data)) return tableVue.data;
                if (Array.isArray(tableVue.tableData)) return tableVue.tableData;
                return [];
            };

            const tbody = popover.querySelector('.el-table__body-wrapper tbody');
            if (!tbody) return false;
            const rows = tbody.querySelectorAll('tr.el-table__row');
            if (rows.length === 0) {
                alert('当前表格无数据');
                return false;
            }

            removeAll(); // 清理残留

            let added = 0;
            rows.forEach((row, idx) => {
                const firstCell = row.querySelector('td:first-child .cell');
                if (!firstCell) return;

                firstCell.style.display = 'flex';
                firstCell.style.alignItems = 'center';
                firstCell.style.gap = '6px';

                const delBtn = document.createElement('span');
                delBtn.textContent = 'D';
                delBtn.className = 'ylt-inline-delete';
                delBtn.title = '删除';
                delBtn.style.cssText = `
                display: inline-flex;
                justify-content: center;
                align-items: center;
                width: 18px;
                height: 18px;
                background-color: #f56c6c;
                color: white;
                border-radius: 3px;
                font-size: 12px;
                font-weight: bold;
                cursor: pointer;
                user-select: none;
                margin-left: 2px;
                flex-shrink: 0;
            `;

                delBtn.onclick = async (e) => {
                    e.stopPropagation();
                    if (timer) clearTimeout(timer);
                    const currentData = getCurrentData();
                    if (!currentData.length) { alert('无法获取联系人列表'); return; }
                    const currentRow = delBtn.closest('tr');
                    if (!currentRow) return;
                    const currentRows = Array.from(tbody.querySelectorAll('tr.el-table__row'));
                    const rowIndex = currentRows.indexOf(currentRow);
                    if (rowIndex === -1) return;
                    const rowData = currentData[rowIndex];
                    if (!rowData || !rowData.id) { alert('无法获取联系人信息'); return; }

                    const contactId = rowData.id;
                    const contactName = rowData.name || '未知';
                    const company = rowData.companyName || rowData.affiliatedName || '未知企业';
                    const phone = rowData.mobile || rowData.phone || '未填写';
                    const address = rowData.address || '未填写';

                    const msg = `确定删除以下联系人吗？\n\nID：${contactId}\n收货人：${contactName}\n企业：${company}\n电话：${phone}\n地址：${address}`;
                    if (!confirm(msg)) return;

                    try {
                        const result = await makeApiRequest('deleteContact', { id: contactId });
                        if (result.code === 200 && result.success === true) {
                            showToast(`✅ 已删除 ${contactName}`, 1000);
                            const searchBtn = popover.querySelector('.el-input-group__append button');
                            if (searchBtn) {
                                searchBtn.click();
                                setTimeout(() => {
                                    const reAddSuccess = addInternal();
                                    if (reAddSuccess) {
                                        if (timer) clearTimeout(timer);
                                        timer = setTimeout(() => {
                                            if (active) {
                                                removeAll();
                                                active = false;
                                                console.log('自动清理删除按钮（1分钟未使用）');
                                            }
                                            timer = null;
                                        }, 60000);
                                    } else {
                                        active = false;
                                    }
                                }, 800);
                            } else {
                                alert('删除成功，请手动刷新列表并重新添加按钮');
                                active = false;
                            }
                        } else {
                            alert(`删除失败：${result.message || '未知错误'}`);
                        }
                    } catch (err) {
                        alert(`删除出错：${err.message}`);
                    }
                };

                firstCell.appendChild(delBtn);
                added++;
            });
            console.log(`已为 ${added} 行添加删除按钮`);
            return added > 0;
        }

        // 主入口函数：手动开关 + 自动清理
        return function() {
            if (active) {
                if (timer) clearTimeout(timer);
                removeAll();
                active = false;
                console.log('手动关闭删除按钮');
            } else {
                const success = addInternal();
                if (success) {
                    active = true;
                    if (timer) clearTimeout(timer);
                    timer = setTimeout(() => {
                        if (active) {
                            removeAll();
                            active = false;
                            console.log('自动清理删除按钮（1分钟未使用）');
                        }
                        timer = null;
                    }, 60000);
                    console.log('删除按钮已开启，1分钟后自动清理');
                }
            }
        };
    })();



    // ============= 装卸费0.18计算审核 =============
    function calculateStevedoreRate() {
        // 1. 判断当前页面是否为装卸结算综合查询页面
        const targetHash = '#/finance/stevedore/query';
        if (window.location.hash !== targetHash) {
            // 跳转到目标页面
            window.location.href = 'https://ylt.cdhywl.cn/pt/' + targetHash;
            return; // 停止执行，页面跳转后脚本会重新加载
        }

        // 2. 定位提成详情弹窗
        const dialogBody = document.querySelector('.item-dialog.ylt-dialog .el-dialog__body');
        if (!dialogBody) {
            alert('未找到提成详情弹窗，请先点击表格中的“审核”按钮打开查看提成');
            return;
        }

        // 3. 获取第一个表格（装卸工信息表）
        const table = dialogBody.querySelector('.el-table.ylt-table-minor');
        if (!table) {
            alert('未找到装卸信息表格');
            return;
        }

        const tbody = table.querySelector('tbody');
        if (!tbody) {
            alert('表格无数据');
            return;
        }
        const row = tbody.querySelector('tr');
        if (!row) {
            alert('表格无数据行');
            return;
        }

        // 第5列（件数）和第6列（费用）的输入框
        const qtyTd = row.querySelector('td:nth-child(5)');
        const costTd = row.querySelector('td:nth-child(6)');
        if (!qtyTd || !costTd) {
            alert('未找到件数或费用列');
            return;
        }

        const qtyInput = qtyTd.querySelector('input');
        const costInput = costTd.querySelector('input');
        if (!qtyInput || !costInput) {
            alert('未找到输入框，请确保弹窗已完全加载');
            return;
        }

        const qty = parseFloat(qtyInput.value);
        if (isNaN(qty) || qty <= 0) {
            alert('请输入有效的装卸件数（正整数）');
            return;
        }

        const result = qty * 0.18;
        const formatted = result.toFixed(2);
        const message = `${qty}件 × 0.18元/件 = ${formatted}元`;

        showDialog(message, {
            title: '计算装卸费',
            buttons: [
                { text: '确 定', value: true, primary: true },
                { text: '取 消', value: false, primary: false }
            ],
            width: '400px',
            height: 'auto'
        }).then(confirmed => {
            if (confirmed) {
                costInput.value = formatted;
                costInput.dispatchEvent(new Event('input', { bubbles: true }));
                costInput.dispatchEvent(new Event('change', { bubbles: true }));
                showToast(`已填入费用：${formatted} 元`);
            }
        });
    }


    // ============= 统计驻厂数据 =============
    function exportResidentStats() {
        // 0. 页面跳转逻辑
        const targetUrl = 'https://ylt.cdhywl.cn/pt/#/operate/work';
        if (window.location.href !== targetUrl) {
            window.location.href = targetUrl;
            return;
        }

        // ----- 内置指定企业列表（可在此增删） -----
        const TARGET_COMPANIES = [
            '四川徽乐药业有限公司',
            '四川启航医药有限公司',
            '四川和济方药业有限公司',
            '四川阿斯迈医药有限公司',
            '四川广元蓉成制药有限公司',
            '西藏春天酒业有限公司',

            // 添加更多企业名称
        ];

        // 1. 定位驻厂统计面板
        const panel = document.querySelector('#pane-resident');
        if (!panel) {
            alert('未找到驻厂统计面板，请确保当前在“工作统计”页面的“驻厂统计”标签下');
            return;
        }
        const table = panel.querySelector('.el-table');
        if (!table) {
            alert('未找到数据表格');
            return;
        }

        const rows = table.querySelectorAll('tbody tr');
        if (!rows.length) {
            alert('表格无数据');
            return;
        }

        // 2. 提取数据
        const data = [];
        let totalLepu = 0;

        rows.forEach(row => {
            const tds = row.querySelectorAll('td');
            if (tds.length < 4) return;
            const company = tds[0].textContent.trim();
            const sender = tds[1].textContent.trim();
            const orderCount = tds[2].textContent.trim();
            const pieceCount = parseInt(tds[3].textContent.trim(), 10) || 0;

            data.push({ company, sender, orderCount, pieceCount });

            if (company === '四川乐谱康医药有限公司') {
                totalLepu += pieceCount;
            }
        });

        // 3. 辅助对齐函数（显示宽度计算）
        function getDisplayWidth(str) {
            let width = 0;
            for (let i = 0; i < str.length; i++) {
                const code = str.charCodeAt(i);
                if (code >= 0x4E00 && code <= 0x9FA5) width += 2;
                else if (code >= 0xFF00 && code <= 0xFFEF) width += 2;
                else if (code > 0xFF) width += 2;
                else width += 1;
            }
            return width;
        }

        function padRight(str, targetWidth) {
            const cur = getDisplayWidth(str);
            if (cur >= targetWidth) return str;
            return str + ' '.repeat(targetWidth - cur);
        }

        function padLeft(str, targetWidth) {
            const cur = getDisplayWidth(str);
            if (cur >= targetWidth) return str;
            return ' '.repeat(targetWidth - cur) + str;
        }

        const col1Width = 40; // 所属企业
        const col2Width = 40; // 发货企业
        const col3Width = 12; // 出货单数
        const col4Width = 12; // 出货件数

        // 4. 构建全量数据（对齐）
        const header =
              padRight('所属企业', col1Width) +
              padRight('发货企业', col2Width) +
              padLeft('出货单数', col3Width) +
              padLeft('出货件数', col4Width);

        const lines = data.map(row =>
                               padRight(row.company, col1Width) +
                               padRight(row.sender, col2Width) +
                               padLeft(row.orderCount, col3Width) +
                               padLeft(String(row.pieceCount), col4Width)
                              );

        // 5. 提取指定企业数据（发货企业、数量）
        const targetRows = data.filter(row => TARGET_COMPANIES.includes(row.company));
        // 对齐展示（只显示发货企业和件数）
        const targetHeader =
              padRight('发货企业', col2Width) +
              padLeft('出货件数', col4Width);
        const targetLines = targetRows.map(row =>
                                           padRight(row.sender, col2Width) +
                                           padLeft(String(row.pieceCount), col4Width)
                                          );

        // 用于复制的纯文本（Tab分隔，只含发货企业和件数）
        const targetCopyText = targetRows
        .map(row => `${row.sender}\t${row.pieceCount}`)
        .join('\n');

        // 6. 生成最终结果文本
        let fullResult = '【乐谱康统计】\n';
        fullResult += `四川乐谱康医药有限公司总件数：${totalLepu}\n\n`;

        // 指定企业数据
        fullResult += '【指定企业发货数据】\n';
        if (targetRows.length) {
            fullResult += targetHeader + '\n';
            fullResult += targetLines.join('\n') + '\n\n';
        } else {
            fullResult += '（无匹配数据）\n\n';
        }

        // 所有数据
        fullResult += '【所有数据】\n';
        fullResult += header + '\n';
        fullResult += lines.join('\n') + '\n';

        // 7. 展示弹窗
        showDialog(fullResult, {
            title: '驻厂统计导出',
            width: 'auto',
            height: 'auto',
            buttons: [
                { text: '复制全部', value: 'all', primary: true },
                { text: '复制指定企业', value: 'target', primary: false },
                { text: '关闭', value: null, primary: false }
            ]
        }).then(btnValue => {
            if (btnValue === 'all') {
                GM_setClipboard(fullResult, 'text');
                showToast('已复制全部数据', 1500);
            } else if (btnValue === 'target') {
                if (!targetCopyText.trim()) {
                    alert('指定企业无匹配数据');
                    return;
                }
                GM_setClipboard(targetCopyText, 'text');
                showToast('已复制指定企业', 1500);
            }
        });
    }



    // ============= 按【专线企业】关键字勾选 / 取消勾选 =============

    // 1) 找到包含"专线企业"表头的订单表格，返回 { table, columnIndex }（columnIndex 为 0 起数据列索引）
    function findOrderTableWithLineCompany() {
        const tables = document.querySelectorAll('.el-table');
        for (const table of tables) {
            // 只看主表（有数据行的）
            const bodyWrapper = table.querySelector('.el-table__body-wrapper');
            if (!bodyWrapper) continue;

            const headerCells = table.querySelectorAll('.el-table__header-wrapper thead th .cell');
            for (let i = 0; i < headerCells.length; i++) {
                if (headerCells[i].textContent.trim() === '专线企业') {
                    return { table, columnIndex: i };
                }
            }
        }
        return null;
    }

    // 2) 提取所有行 + 每行的专线企业文本
    function getRowsWithLineCompany() {
        const info = findOrderTableWithLineCompany();
        if (!info) return [];
        const { table, columnIndex } = info;

        const tbody = table.querySelector('.el-table__body-wrapper tbody');
        if (!tbody) return [];

        const rows = tbody.querySelectorAll('tr.el-table__row');
        return Array.from(rows).map(row => {
            // 优先取 .cell 内第一个 span 的文本（避免 ylt-badge 干扰）
            let lineCompany = '';
            const tds = row.querySelectorAll('td');
            const td = tds[columnIndex];
            if (td) {
                const cell = td.querySelector('.cell');
                if (cell) {
                    const firstSpan = cell.querySelector('span:not(.ylt-badge)');
                    lineCompany = (firstSpan ? firstSpan.textContent : cell.textContent).trim();
                } else {
                    lineCompany = td.textContent.trim();
                }
            }
            return { row, lineCompany };
        });
    }

    // 3) 把某行勾选状态切换到目标值（true=勾选 / false=取消勾选）
    //    返回 true 表示状态有变化；false 表示本来就符合
    function ensureRowChecked(row, shouldCheck) {
        const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
        if (!checkbox) return false;
        if (checkbox.checked === shouldCheck) return false;

        // 用原生 click 触发 Element UI 的 change 逻辑（最可靠）
        checkbox.click();
        return true;
    }

    // 4) 【勾选指定专线】按关键字勾选（已勾选的保持，不动）
    function onKeywordCheck() {
        // ---- 局部配置（改这里即可）----
        const ALL_SELECT_CODE = '001';                  // 输入该代码即全选
        const EXCLUDE_LINE_COMPANIES = ['九州通', '药易达']; // 全选时排除的专线企业

        const raw = prompt(
            '请输入【专线企业】关键字：\n' +
            '• 留空 → 匹配专线企业为空白的行\n' +
            `• 输入 ${ALL_SELECT_CODE} → 全选（自动排除空白行和黑名单企业）\n` +
            '• 输入其它文字 → 匹配专线企业包含该文字的行'
        );
        if (raw === null) return;
        const keyword = raw.trim();

        const rows = getRowsWithLineCompany();
        if (rows.length === 0) {
            alert('未找到订单表格或"专线企业"列，请确认当前在订单列表页且有数据。');
            return;
        }

        const isAllMode = keyword === ALL_SELECT_CODE;
        let matched = 0, changed = 0, excluded = 0;

        for (const { row, lineCompany } of rows) {
            let isMatch;
            if (isAllMode) {
                const skip = lineCompany === '' || EXCLUDE_LINE_COMPANIES.some(k => k && lineCompany.includes(k));
                if (skip) excluded++;
                isMatch = !skip;
            } else if (keyword === '') {
                isMatch = lineCompany === '';
            } else {
                isMatch = lineCompany.includes(keyword);
            }

            if (isMatch) {
                matched++;
                if (ensureRowChecked(row, true)) changed++;
            }
        }

        const msg = isAllMode
        ? `【全选】共 ${rows.length} 行，排除 ${excluded} 行（空白+黑名单），匹配 ${matched} 行，新增勾选 ${changed} 行`
        : keyword === ''
        ? `【专线企业为空】匹配 ${matched} 行，新增勾选 ${changed} 行`
            : `关键字【${keyword}】匹配 ${matched} 行，新增勾选 ${changed} 行`;
        showToast(msg, 2500);
        console.log('[勾选指定专线] ' + msg);
    }



    // 5) 【取消勾选指定专线】按关键字取消勾选（原本未勾选的保持，不动）
    function onKeywordUncheck() {
        // ---- 局部配置（改这里即可）----
        const ALL_SELECT_CODE = '001';                  // 输入该代码即取消勾选所有
        const EXCLUDE_LINE_COMPANIES = ['九州通', '药易达']; // 全选时排除的专线企业（保持原状）

        const raw = prompt(
            '请输入【专线企业】关键字：\n' +
            '• 留空 → 匹配专线企业为空白的行\n' +
            `• 输入 ${ALL_SELECT_CODE} → 取消勾选所有（自动排除空白行和黑名单企业，保留其原状）\n` +
            '• 输入其它文字 → 匹配专线企业包含该文字的行'
        );
        if (raw === null) return;
        const keyword = raw.trim();

        const rows = getRowsWithLineCompany();
        if (rows.length === 0) {
            alert('未找到订单表格或"专线企业"列，请确认当前在订单列表页且有数据。');
            return;
        }

        const isAllMode = keyword === ALL_SELECT_CODE;
        let matched = 0, changed = 0, excluded = 0;

        for (const { row, lineCompany } of rows) {
            let isMatch;
            if (isAllMode) {
                const skip = lineCompany === '' || EXCLUDE_LINE_COMPANIES.some(k => k && lineCompany.includes(k));
                if (skip) excluded++;
                isMatch = !skip;
            } else if (keyword === '') {
                isMatch = lineCompany === '';
            } else {
                isMatch = lineCompany.includes(keyword);
            }

            if (isMatch) {
                matched++;
                if (ensureRowChecked(row, false)) changed++;
            }
        }

        const msg = isAllMode
        ? `【全不选】共 ${rows.length} 行，排除 ${excluded} 行（空白+黑名单，保持原状），匹配 ${matched} 行，取消勾选 ${changed} 行`
        : keyword === ''
        ? `【专线企业为空】匹配 ${matched} 行，取消勾选 ${changed} 行`
            : `关键字【${keyword}】匹配 ${matched} 行，取消勾选 ${changed} 行`;
        showToast(msg, 2500);
        console.log('[取消勾选指定专线] ' + msg);
    }





    //  【反选勾选】对当前订单表格的所有数据行做状态取反：
    //    已勾选的取消、未勾选的勾上；原本状态一律不保留
    function invertOrderSelection() {
        // 复用前面定位「订单主表」的逻辑：优先按"专线企业"列定位，
        // 找不到（如某些没有该列的页面）则退化为"第一个含复选框数据行的表格"
        let table = null;
        const info = findOrderTableWithLineCompany();
        if (info) {
            table = info.table;
        } else {
            // 兜底：遍历所有 el-table，找第一个有 tr.el-table__row + checkbox 的
            const allTables = document.querySelectorAll('.el-table');
            for (const t of allTables) {
                const body = t.querySelector('.el-table__body-wrapper');
                if (!body) continue;
                const firstRow = body.querySelector('tr.el-table__row');
                if (firstRow && firstRow.querySelector('.el-checkbox__input input[type="checkbox"]')) {
                    table = t;
                    break;
                }
            }
        }

        if (!table) {
            alert('未找到订单表格，请确认当前在订单列表页且有数据。');
            return;
        }

        const tbody = table.querySelector('.el-table__body-wrapper tbody');
        if (!tbody) {
            alert('未找到表格数据行');
            return;
        }

        const rows = tbody.querySelectorAll('tr.el-table__row');
        if (rows.length === 0) {
            alert('当前表格无数据行，无法反选');
            return;
        }

        let toCheck = 0;   // 本次被勾上的数量
        let toUncheck = 0; // 本次被取消的数量

        rows.forEach(row => {
            const checkbox = row.querySelector('.el-checkbox__input input[type="checkbox"]');
            if (!checkbox) return;
            // 无论原来什么状态，都翻转一次
            if (checkbox.checked) {
                checkbox.click();
                toUncheck++;
            } else {
                checkbox.click();
                toCheck++;
            }
        });

        const msg = `反选完成：新勾选 ${toCheck} 行，取消勾选 ${toUncheck} 行（共 ${rows.length} 行）`;
        showToast(msg, 2500);
        console.log('[反选勾选] ' + msg);
    }


    //==================== 辅助函数 ====================
    // 显示短暂提示（1秒后自动消失）公共函数
    function showToast(message, duration = 1000) {
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.style.cssText = `
        position: fixed;
        top: 80px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0,0,0,0.7);
        color: white;
        padding: 8px 16px;
        border-radius: 20px;
        font-size: 14px;
        z-index: 100000;
        pointer-events: none;
        white-space: nowrap;
    `;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), duration);
    }

    //新增「记录」函数
    function recordSelectedOrderCodes() {
        const selected = getOrderNumbers(true);
        if (selected.length === 0) {
            alert('请先勾选订单');
            return;
        }
        let added = 0;
        for (const code of selected) {
            if (!recordedOrderCodes.includes(code)) {
                recordedOrderCodes.push(code);
                added++;
            }
        }
        const btn = [...document.querySelectorAll('#ylt-helper-container button')]
        .find(b => b.textContent.startsWith('【记录】勾选订单号'));
        if (btn) btn.textContent = `【记录】勾选订单号 (${recordedOrderCodes.length})`;

        showToast(`本次 ${selected.length} 个，新增 ${added} 个（累计 ${recordedOrderCodes.length} 个）`, 2000);
    }






    /*==================== 辅助函数 ====================
 * 通用弹窗函数（支持信息展示和确认对话框）
 * @param {string} content 显示的内容（支持纯文本，自动保留换行）
 * @param {Object} options 配置选项（所有参数可选）
 * @param {string} options.title 标题，默认 "提示"
 * @param {Array} options.buttons 按钮配置数组，例如：
 *        [{ text: '确定', value: true, primary: true }, { text: '取消', value: false }]
 *        如果为空或未提供，则显示一个“关闭”按钮。
 * @param {number|string} options.width 宽度，默认 '60%'（兼容原 showCustomAlert）
 * @param {number|string} options.height 高度（百分比或像素），默认 '50%'
 * @param {Object} options.position 位置 { left, top }，支持 px 或 %，不设置则居中
 * @param {boolean} options.draggable 是否可拖动，默认 true（原 showCustomAlert 支持）
 * @returns {Promise<any>} 返回用户点击按钮对应的 value 值；若点击关闭，返回 null
 */
    //     function showDialog(content, options = {}) {
    //         return new Promise((resolve) => {
    //             const {
    //                 title = '提示',
    //                 buttons = null,
    //                 width = 'auto',
    //                 height = 'auto',
    //                 position = null,
    //                 draggable = true,
    //                 contentStyle = '', // 新增，允许传入自定义样式
    //                 htmlContent = null, // 【新增】直接渲染 HTML（优先于 content）
    //                 onRendered = null // 【新增】内容渲染到 DOM 后的回调，用于绑定事件
    //             } = options;

    //             // 移除旧弹窗
    //             const oldDialog = document.getElementById('ylt-custom-alert');
    //             if (oldDialog) oldDialog.remove();

    //             const alertBox = document.createElement('div');
    //             alertBox.id = 'ylt-custom-alert';
    //             alertBox.style.cssText = `
    //             position: fixed;
    //             background: white;
    //             border-radius: 8px;
    //             box-shadow: 0 0 20px rgba(0,0,0,0.3);
    //             z-index: 99999;
    //             display: flex;
    //             flex-direction: column;
    //             overflow: hidden;
    //         `;
    //             alertBox.style.width = typeof width === 'number' ? width + 'px' : width;
    //             alertBox.style.maxWidth = '90%';
    //             alertBox.style.minWidth = '300px';
    //             if (height) {
    //                 alertBox.style.height = typeof height === 'number' ? height + 'px' : height;
    //                 alertBox.style.maxHeight = '90%';
    //                 alertBox.style.minHeight = '200px';
    //             }

    //             if (position && position.left && position.top) {
    //                 alertBox.style.left = position.left;
    //                 alertBox.style.top = position.top;
    //                 alertBox.style.transform = 'none';
    //             } else {
    //                 alertBox.style.left = '50%';
    //                 alertBox.style.top = '50%';
    //                 alertBox.style.transform = 'translate(-50%, -50%)';
    //             }

    //             // 标题栏
    //             const header = document.createElement('div');
    //             header.className = 'ylt-alert-header';
    //             header.style.cssText = `
    //             padding: 12px 20px;
    //             background: #409eff;
    //             color: white;
    //             font-weight: bold;
    //             display: flex;
    //             justify-content: space-between;
    //             align-items: center;
    //             cursor: ${draggable ? 'move' : 'default'};
    //             user-select: none;
    //         `;
    //             header.innerHTML = `<span>${escapeHtml(title)}</span><button class="ylt-alert-close" style="background:none; border:none; color:white; font-size:24px; cursor:pointer;">×</button>`;

    //             // 内容区（可滚动），应用 contentStyle
    //             const contentBox = document.createElement('div');
    //             contentBox.className = 'ylt-alert-content';
    //             contentBox.style.cssText = `
    //             white-space: pre-wrap;
    //             font-family: monospace;
    //             line-height: 1.6;
    //             padding: 20px;
    //             overflow-y: auto;
    //             flex: 1;
    //             ${contentStyle}
    //         `;
    //             if (htmlContent != null) {
    //                 contentBox.innerHTML = htmlContent;
    //             } else {
    //                 contentBox.textContent = content;
    //             }

    //             // 按钮区域
    //             const buttonArea = document.createElement('div');
    //             buttonArea.style.cssText = `
    //             padding: 12px 20px;
    //             display: flex;
    //             justify-content: flex-end;
    //             gap: 12px;
    //             border-top: 1px solid #e4e7ed;
    //             background: #fafafa;
    //         `;

    //             const closeDialog = (result) => {
    //                 if (alertBox && alertBox.parentNode) alertBox.remove();
    //                 resolve(result);
    //             };

    //             header.querySelector('.ylt-alert-close').onclick = () => closeDialog(null);

    //             const btnList = buttons && buttons.length ? buttons : [{ text: '关闭', value: null, primary: false }];
    //             for (const btn of btnList) {
    //                 const btnEl = document.createElement('button');
    //                 btnEl.textContent = btn.text;
    //                 btnEl.style.cssText = `
    //                 padding: 8px 20px;
    //                 background: ${btn.primary ? '#409eff' : '#909399'};
    //                 color: white;
    //                 border: none;
    //                 border-radius: 4px;
    //                 cursor: pointer;
    //                 font-size: 14px;
    //             `;
    //                 btnEl.onclick = () => closeDialog(btn.value !== undefined ? btn.value : btn.text);
    //                 buttonArea.appendChild(btnEl);
    //             }

    //             alertBox.appendChild(header);
    //             alertBox.appendChild(contentBox);
    //             if (btnList.length > 0) alertBox.appendChild(buttonArea);
    //             document.body.appendChild(alertBox);

    //             // 【新增】内容渲染完成后的回调（用于绑定事件）
    //             if (typeof onRendered === 'function') {
    //                 try { onRendered(contentBox, alertBox); } catch (e) { console.error('onRendered 执行出错:', e); }
    //             }

    //             // 拖动功能
    //             if (draggable) {
    //                 let isDragging = false, startX, startY, startLeft, startTop;
    //                 header.onmousedown = (e) => {
    //                     if (e.target === header.querySelector('.ylt-alert-close')) return;
    //                     isDragging = true;
    //                     startX = e.clientX;
    //                     startY = e.clientY;
    //                     const rect = alertBox.getBoundingClientRect();
    //                     startLeft = rect.left;
    //                     startTop = rect.top;
    //                     document.onmousemove = (moveEvent) => {
    //                         if (!isDragging) return;
    //                         alertBox.style.left = startLeft + moveEvent.clientX - startX + 'px';
    //                         alertBox.style.top = startTop + moveEvent.clientY - startY + 'px';
    //                         alertBox.style.transform = 'none';
    //                     };
    //                     document.onmouseup = () => {
    //                         isDragging = false;
    //                         document.onmousemove = null;
    //                         document.onmouseup = null;
    //                     };
    //                     e.preventDefault();
    //                 };
    //             }

    //             function escapeHtml(str) {
    //                 return str.replace(/[&<>]/g, function(m) {
    //                     if (m === '&') return '&amp;';
    //                     if (m === '<') return '&lt;';
    //                     if (m === '>') return '&gt;';
    //                     return m;
    //                 });
    //             }
    //         });
    //     }


    /*==================== 辅助函数 ====================
 * 通用弹窗函数（屏幕居中，支持移动端 dvh 动态视口）
 * 参数与原版完全兼容，新增 mask / maskClosable 可选
 */
    function showDialog(content, options = {}) {
        return new Promise((resolve) => {
            const {
                title = '提示',
                buttons = null,
                width = 'auto',
                height = 'auto',
                position = null,
                draggable = true,
                contentStyle = '',
                htmlContent = null,
                onRendered = null,
                mask = true,
                maskClosable = false
            } = options;

            // 清理旧弹窗 & 遮罩
            const oldOverlay = document.getElementById('ylt-dialog-overlay');
            if (oldOverlay) oldOverlay.remove();
            const oldDialog = document.getElementById('ylt-custom-alert');
            if (oldDialog) oldDialog.remove();

            // ===== 遮罩层（屏幕居中核心） =====
            let overlay = null;
            const useFixedPosition = position && position.left && position.top;
            if (mask && !useFixedPosition) {
                overlay = document.createElement('div');
                overlay.id = 'ylt-dialog-overlay';
                overlay.style.cssText = `
                position: fixed;
                inset: 0;
                background: rgba(0,0,0,0.3);
                z-index: 99998;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 12px;
                box-sizing: border-box;
            `;
            }

            // ===== 弹窗本体 =====
            const alertBox = document.createElement('div');
            alertBox.id = 'ylt-custom-alert';
            alertBox.style.cssText = `
            position: relative;
            left: auto; top: auto;
            transform: none;
            margin: 0;
            background: white;
            border-radius: 8px;
            box-shadow: 0 0 20px rgba(0,0,0,0.3);
            display: flex;
            flex-direction: column;
            overflow: hidden;
            box-sizing: border-box;
            z-index: 99999;
        `;

            // 宽度：auto → 内容自适应（显式覆盖 CSS 的 80%）
            if (width && width !== 'auto') {
                alertBox.style.width = typeof width === 'number' ? width + 'px' : width;
            } else {
                alertBox.style.width = 'auto';
                alertBox.style.minWidth = '300px';
            }
            alertBox.style.maxWidth = '90vw';

            // 高度：auto → 内容高度
            if (height && height !== 'auto') {
                alertBox.style.height = typeof height === 'number' ? height + 'px' : height;
            } else {
                alertBox.style.height = 'auto';
                alertBox.style.minHeight = '200px';
            }
            alertBox.style.maxHeight = '88vh';
            alertBox.style.maxHeight = '88dvh';

            if (useFixedPosition) {
                alertBox.style.position = 'fixed';
                alertBox.style.left = position.left;
                alertBox.style.top = position.top;
                alertBox.style.transform = 'none';
            }

            // ===== 标题栏 =====
            const header = document.createElement('div');
            header.className = 'ylt-alert-header';
            header.style.cssText = `
            padding: 12px 20px;
            background: #409eff;
            color: white;
            font-weight: bold;
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: ${draggable ? 'move' : 'default'};
            user-select: none;
            flex-shrink: 0;
        `;
            header.innerHTML = `<span>${escapeHtml(title)}</span><button class="ylt-alert-close" style="background:none;border:none;color:white;font-size:24px;cursor:pointer;padding:0 10px;line-height:1;">×</button>`;

            // ===== 内容区（弹性+滚动） =====
            const contentBox = document.createElement('div');
            contentBox.className = 'ylt-alert-content';
            contentBox.style.cssText = `
            white-space: pre-wrap;
            font-family: monospace;
            line-height: 1.6;
            padding: 20px;
            box-sizing: border-box;
            flex: 1 1 auto;
            min-height: 0;
            max-height: none;
            overflow: auto;
            ${contentStyle}
        `;
            if (htmlContent != null) contentBox.innerHTML = htmlContent;
            else contentBox.textContent = content;

            // ===== 按钮区 =====
            const buttonArea = document.createElement('div');
            buttonArea.style.cssText = `
            padding: 12px 20px;
            display: flex;
            justify-content: flex-end;
            flex-wrap: wrap;
            gap: 12px;
            border-top: 1px solid #e4e7ed;
            background: #fafafa;
            flex-shrink: 0;
        `;

            const closeDialog = (result) => {
                if (overlay && overlay.parentNode) overlay.remove();
                else if (alertBox.parentNode) alertBox.remove();
                resolve(result);
            };
            header.querySelector('.ylt-alert-close').onclick = () => closeDialog(null);

            const btnList = (buttons && buttons.length) ? buttons : [{ text: '关闭', value: null, primary: false }];
            for (const btn of btnList) {
                const btnEl = document.createElement('button');
                btnEl.textContent = btn.text;
                btnEl.style.cssText = `
                padding: 8px 20px;
                background: ${btn.primary ? '#409eff' : '#909399'};
                color: white;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-size: 14px;
            `;
                btnEl.onclick = () => closeDialog(btn.value !== undefined ? btn.value : btn.text);
                buttonArea.appendChild(btnEl);
            }

            alertBox.appendChild(header);
            alertBox.appendChild(contentBox);
            if (btnList.length > 0) alertBox.appendChild(buttonArea);

            // ===== 挂载 =====
            if (overlay) {
                document.body.appendChild(overlay);
                overlay.appendChild(alertBox);
                if (maskClosable) {
                    overlay.addEventListener('click', (e) => {
                        if (e.target === overlay) closeDialog(null);
                    });
                }
            } else {
                if (!useFixedPosition) {
                    alertBox.style.position = 'fixed';
                    alertBox.style.left = '50%';
                    alertBox.style.top = '50%';
                    alertBox.style.transform = 'translate(-50%,-50%)';
                }
                document.body.appendChild(alertBox);
            }

            if (typeof onRendered === 'function') {
                try { onRendered(contentBox, alertBox); } catch (e) { console.error('onRendered 出错:', e); }
            }

            // ===== 拖动（首次拖动脱离 flex） =====
            if (draggable) {
                let isDragging = false, startX, startY, startLeft, startTop, detached = false;
                header.addEventListener('mousedown', (e) => {
                    if (e.target === header.querySelector('.ylt-alert-close')) return;
                    e.preventDefault();
                    const rect = alertBox.getBoundingClientRect();
                    if (!detached) {
                        alertBox.style.position = 'fixed';
                        alertBox.style.left = rect.left + 'px';
                        alertBox.style.top = rect.top + 'px';
                        alertBox.style.transform = 'none';
                        alertBox.style.margin = '0';
                        detached = true;
                    }
                    isDragging = true;
                    startX = e.clientX; startY = e.clientY;
                    startLeft = parseFloat(alertBox.style.left) || rect.left;
                    startTop = parseFloat(alertBox.style.top) || rect.top;

                    const onMove = (m) => {
                        if (!isDragging) return;
                        const maxL = window.innerWidth - alertBox.offsetWidth;
                        const maxT = window.innerHeight - alertBox.offsetHeight;
                        const nl = Math.max(0, Math.min(startLeft + m.clientX - startX, maxL));
                        const nt = Math.max(0, Math.min(startTop + m.clientY - startY, maxT));
                        alertBox.style.left = nl + 'px';
                        alertBox.style.top = nt + 'px';
                    };
                    const onUp = () => {
                        isDragging = false;
                        document.removeEventListener('mousemove', onMove);
                        document.removeEventListener('mouseup', onUp);
                    };
                    document.addEventListener('mousemove', onMove);
                    document.addEventListener('mouseup', onUp);
                });
            }

            function escapeHtml(str) {
                return String(str == null ? '' : str).replace(/[&<>]/g, (m) =>
                                                              m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;');
            }
        });
    }







    // 创建顶部工具栏容器  工具栏容器初始化部分
    const helperContainer = document.createElement('div');
    helperContainer.id = 'ylt-helper-container';
    // 移动端默认显示工具栏
    if (isMobileDevice()) {
        helperContainer.classList.add('active');
    }
    document.body.prepend(helperContainer);



    // 添加下拉菜单到工具栏
    const moreFunctionsDingdan = createDropdownButton('快捷导航', [
        { text: '订单查询', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/orders/search';}},
        { text: '在线下单', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/corder/general';}},
        { text: '【审核】', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/orders/audit';}},
        { text: '【分拨】', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/distrib/distrib';}},
        { text: '派车记录', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/dispatch/record';}},
        { text: '库存查询', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/storage/stock';}},
        { text: '手动入库', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/storage/handle/manual?mode=in';}},
        { text: '手动出库', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/storage/handle/manual?mode=out';}},
        { text: '云仓处理', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/storage/handle';}},
        { text: '云仓记录', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/storage/record';}},
        { text: '【盘点】', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/storage/stock/check';}},
        { text: '登录小号', action: autoFillAndLogin },
        { text: '搜索通讯录', action: SearchReceiver },
        { text: '修改通讯录', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/cresource/contacts';}},
        { text: '货品管理', action: () => {window.location.href = 'https://ylt.cdhywl.cn/pt/#/cresource/drug';}},
        { text: '打印订单',action: () => {const printBtn = Array.from(document.querySelectorAll('button span')) .find(el => el.textContent === '打印订单');if (printBtn) printBtn.parentElement.click();}},
        { text: '打印标签',action: () => {const printBtn = Array.from(document.querySelectorAll('button span')) .find(el => el.textContent === '打印标签');if (printBtn) printBtn.parentElement.click();}},
        { text: '打印Print', action: doPrint },

    ]);


    //True 搜索发货企业   false 搜索所属企业
    const quickSearchCompany = createDropdownButton('快搜企业', [
        { text: '阿斯迈', action: () => FastSearchonclick("阿斯迈") },
        { text: '天脉', action: () => FastSearchonclick("天脉") },
        { text: '和济方', action: () => FastSearchonclick("和济方") },
        { text: '徽乐', action: () => FastSearchonclick("徽乐") },
        { text: '启航', action: () => FastSearchonclick("启航") },
        { text: '蓉成', action: () => FastSearchonclick("蓉成",false) },
        { text: '高原', action: () => FastSearchonclick("高原明珠") },
        { text: '彩虹', action: () => FastSearchonclick("彩虹") },
        { text: '春天听花', action: () => FastSearchonclick("春天") },
        { text: '德格', action: () => FastSearchonclick("德格心之力") },
    ]);


    const moreFunctionsMenu = createDropdownButton('更多功能1', [
        { text: '通过审核', action: () => changeShippingRoute('verify') },
        { text: '反选勾选', action: () => invertOrderSelection() },
        { text: '勾选指定专线', action: () => onKeywordCheck() },
        { text: '取消勾选指定专线', action: () => onKeywordUncheck() },
        { text: '重新匹配', action: () => changeShippingRoute('rematchLine') },
        { text: '改【城配】', action: () => changeShippingRoute('rematchDistribution') },
        { text: '改【九州通】', action: () => changeShippingRoute('detailChangeOrderLineMatchJZT') },
        { text: '改【安能】', action: () => changeShippingRoute('detailChangeOrderLineMatchAN') },
        { text: '改【药易达】', action: () => changeShippingRoute('detailChangeOrderLineMatchYLD') },
        { text: '改【力展】', action: () => changeShippingRoute('detailChangeOrderLineMatchZT') },
        { text: '【记录】勾选订单号', action: recordSelectedOrderCodes },
        { text: '【入仓揽货】Clear', action: () => handleDistributionClick () },
        { text: '添加行内删除按钮', action: addDeleteButtonsToReceiverTable },
        { text: '统计订单明细', action: getOrderDetailsSummary },
        { text: '复制订单号', action: () => CopyDingdanBianHao() },
        { text: '生成条码/二维码', action: () => showBarcodeUI() },
        { text: '选中/剪辑版条码', action: handleClipboardBarcode },
        { text: '设置今日日期', action: setBeginDateToToday },
    ]);


    const moreFunctionsMenu2 = createDropdownButton('更多功能2', [
        { text: '计算装卸费0.18/件', action: calculateStevedoreRate },
        { text: '自动装卸结算审核', action: stevedoreAuditLoop },
        { text: '库位批量管理', action: HuaYaoWarehouseTool },
        { text: '统计驻厂数据', action: exportResidentStats },
    ]);


    helperContainer.appendChild(moreFunctionsDingdan);
    helperContainer.appendChild(quickSearchCompany );
    helperContainer.appendChild(moreFunctionsMenu);
    helperContainer.appendChild(moreFunctionsMenu2 );


    // 创建激活按钮
    createActivationButton();

    console.log('药链通增强版已加载');
})();