const campaign = require("../../models/campaign/campaign");
const {
  status: statusEnums,
  campaignType,
  codeStatus,
} = require("../../utils/enums");
const { sendResponse } = require("../../utils/helper");

module.exports.addCampaign = async (req, res) => {
  const { startDate, discount, redemCode } = req.body;
  try {
    const isCodeExist = await campaign.findOne({ redemCode });
    if (isCodeExist) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Redem code already exist"));
    }

    const currentDate = new Date().toISOString().split("T")[0];
    const startDateObj = new Date(startDate).toISOString().split("T")[0];
    let status;

    if (startDateObj === currentDate) {
      status = statusEnums[0];
    }

    let percDiscount = discount / 100;
    const createCampaign = await campaign.create({
      ...req.body,
      discount: percDiscount,
      status,
      redemBy: [],
    });
    res
      .status(201)
      .send(
        sendResponse(true, createCampaign, "Campaign created successfully")
      );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.useCampaign = async (req, res) => {
  const { redemCode, userId } = req.body;
  try {
    const findCampaign = await campaign.findOne({
      redemCode,
      status: codeStatus[0],
    });
    if (!findCampaign) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Érvénytelen beváltási kód"));
    }
    const isAlreadyUsed = findCampaign.redemBy.find(
      (user) => user.toString() === userId
    );
    if (isAlreadyUsed) {
      return res
        .status(400)
        .send(
          sendResponse(false, null, "A beváltási kód már felhasználásra került")
        );
    }

    setTimeout(async () => {
      if (findCampaign.type === campaignType[0]) {
        await campaign.deleteOne({ _id: findCampaign._id });
      }
    }, 0);
    res
      .status(200)
      .send(
        sendResponse(
          true,
          { _id: findCampaign._id, discount: findCampaign.discount },
          "Redem code used successfully"
        )
      );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
